import shutil
import random
from pathlib import Path

base_raw = Path.home() / "Maxica-App" / "datasets_raw"
yolo_dataset_dir = base_raw / "GARBAGE CLASSIFICATION 3.v1i.yolov8"
kaggle_dir = base_raw / "archive" / "Garbage classification" / "Garbage classification"

class_map = {
    "cardboard": 1,
    "glass": 2,
    "metal": 3,
    "paper": 4,
    "plastic": 5
}

random.seed(42)
added_counts = {k: 0 for k in class_map}

for folder_name, class_id in class_map.items():
    src_folder = kaggle_dir / folder_name
    if not src_folder.exists():
        print(f"Warning: Folder not found -> {src_folder}")
        continue

    images = [f for f in src_folder.iterdir() if f.suffix.lower() in [".jpg", ".jpeg", ".png"]]
    random.shuffle(images)

    n_total = len(images)
    n_train = int(n_total * 0.70)
    n_val = int(n_total * 0.20)

    split_files = {
        "train": images[:n_train],
        "valid": images[n_train:n_train + n_val],
        "test": images[n_train + n_val:]
    }

    for split_name, files in split_files.items():
        img_out = yolo_dataset_dir / split_name / "images"
        lbl_out = yolo_dataset_dir / split_name / "labels"
        img_out.mkdir(parents=True, exist_ok=True)
        lbl_out.mkdir(parents=True, exist_ok=True)

        for img_path in files:
            new_stem = f"kaggle_{folder_name}_{img_path.stem}"
            shutil.copy2(img_path, img_out / f"{new_stem}{img_path.suffix}")
            with open(lbl_out / f"{new_stem}.txt", "w") as f:
                f.write(f"{class_id} 0.5 0.5 0.96 0.96\n")
            added_counts[folder_name] += 1

print("Done! Merged image counts:", added_counts)
