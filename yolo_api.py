from pathlib import Path
import io

from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from ultralytics import YOLO


# --------------------------------------------------
# Configuration
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "backend" / "models" / "best3.pt"

# YOLO inference settings: starting values to validate.
IMAGE_SIZE = 640
CONFIDENCE_THRESHOLD = 0.20
IOU_THRESHOLD = 0.45
MAX_DETECTIONS = 30
MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB

if not MODEL_PATH.is_file():
    raise FileNotFoundError(
        f"YOLO model not found at: {MODEL_PATH}"
    )

app = FastAPI(title="Maxica Waste Detection API")

# Load the model only once when the API starts.
model = YOLO(str(MODEL_PATH))


# --------------------------------------------------
# Endpoints
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "Maxica Waste Detection API is running",
        "model": MODEL_PATH.name,
        "image_size": IMAGE_SIZE,
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": model is not None,
        "model_classes": model.names,
    }


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    try:
        # Validate the uploaded file type.
        if (
            not file.content_type
            or not file.content_type.startswith("image/")
        ):
            raise HTTPException(
                status_code=400,
                detail="Please upload a valid image file.",
            )

        # Read at most the configured limit plus one byte.
        image_bytes = await file.read(MAX_UPLOAD_BYTES + 1)

        if not image_bytes:
            raise HTTPException(
                status_code=400,
                detail="The uploaded image is empty.",
            )

        if len(image_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="Image is too large. Maximum size is 15 MB.",
            )

        # Decode the image safely and normalize to RGB.
        try:
            with Image.open(io.BytesIO(image_bytes)) as source:
                source.load()
                image = source.convert("RGB")

        except (
            UnidentifiedImageError,
            OSError,
            ValueError,
        ):
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is not a valid image.",
            )

        image_width, image_height = image.size

        # Run object detection.
        results = model.predict(
            source=image,
            imgsz=IMAGE_SIZE,
            conf=CONFIDENCE_THRESHOLD,
            iou=IOU_THRESHOLD,
            max_det=MAX_DETECTIONS,
            verbose=False,
        )

        if not results:
            raise HTTPException(
                status_code=500,
                detail="The model returned no prediction results.",
            )

        result = results[0]
        detections = []

        if result.boxes is not None:
            for box in result.boxes:
                class_id = int(box.cls[0].item())
                confidence = float(box.conf[0].item())

                # Defensive check for valid class IDs.
                if class_id not in model.names:
                    continue

                coordinates = [
                    round(float(value), 2)
                    for value in box.xyxy[0].tolist()
                ]

                detections.append({
                    "label": model.names[class_id],
                    "confidence": round(confidence, 4),
                    "class_id": class_id,
                    "box": coordinates,
                })

        # Highest-confidence detection first.
        detections.sort(
            key=lambda item: item["confidence"],
            reverse=True,
        )

        if detections:
            best = detections[0]
            label = best["label"]
            confidence = best["confidence"]
        else:
            label = "Unknown item"
            confidence = 0.0

        return {
            "success": True,
            "label": label,
            "confidence": confidence,
            "detections": detections,
            "image_width": image_width,
            "image_height": image_height,
        }

    except HTTPException:
        raise

    except Exception:
        # Keep internal stack traces and implementation details
        # out of the response sent to the mobile app.
        import logging
        logging.exception("Waste detection failed")

        raise HTTPException(
            status_code=500,
            detail="Waste detection failed. Please try again.",
        )

    finally:
        await file.close()