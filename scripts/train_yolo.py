from pathlib import Path
from ultralytics import YOLO

data_yaml = str(Path.home() / "Maxica-App" / "datasets_raw" / "GARBAGE CLASSIFICATION 3.v1i.yolov8" / "data.yaml")

model = YOLO("yolov8n.pt")  # Start fresh from pretrained weights to prevent data leakage
results = model.train(
    data=data_yaml,
    epochs=60,
    imgsz=640,
    batch=16,
    patience=15,
    device="mps",
    seed=42
)
