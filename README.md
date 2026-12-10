# Maxica: A Waste Segregation and Information Assistant Powered by YOLOv8

## Brief Project Description
**Maxica** is a computer-vision-assisted mobile waste-segregation and educational guidance system powered by Ultralytics **YOLOv8n**. Designed to support household source-level waste sorting under Republic Act No. 9003, the system detects and classifies domestic waste items across six categories (**Biodegradable, Cardboard, Glass, Metal, Paper, and Plastic**) using a verified 12,854-image dataset merged from Roboflow and Kaggle. A FastAPI inference server serves the trained model weights (`best3.pt`, 6.2 MB) to a React Native mobile client (`Maxica-App`), which enforces a **75% (`0.75`) confidence acceptance gate** and displays verified U.S. Environmental Protection Agency (EPA) handling and disposal guidelines.

---

## Group Members & Course Information
* **Authors / Group Members:**
  * Hannah L. Ejara
  * Jobelle G. Gepanago
  * Ma. Kayenie May B. Regolis
* **Course:** Introduction to Data Science
* **Instructor / Adviser:** Mr. Maxil S. Urocay
* **Institution:** College of Information Technology, University of Negros Occidental – Recoletos, Inc., Bacolod City, Philippines
* **Academic Term:** First Semester, AY 2026–2027 (December 2026)

---

## Required Python Version
* **Python:** `Python 3.10` or `Python 3.11` (tested on Python 3.10 in Google Colab and Python 3.11 on macOS)
* **Node.js (for Mobile Client):** `Node.js v18+` and `npm` / `Expo CLI`

---

## Required Libraries
### Python Dependencies (`requirements.txt`)
* `ultralytics>=8.0.0` (YOLOv8 training, validation, prediction, and export)
* `torch>=2.0.0` & `torchvision>=0.15.0` (PyTorch deep learning backend)
* `roboflow>=1.1.0` (Primary dataset download)
* `scipy>=1.10.0` (Chi-Square Goodness-of-Fit statistical test)
* `numpy>=1.24.0` & `pandas>=2.0.0` (Tabular auditing and summary metrics)
* `matplotlib>=3.7.0` & `Pillow>=10.0.0` (Visualization, chart generation, and image verification)
* `fastapi>=0.110.0`, `uvicorn>=0.27.0`, `python-multipart>=0.0.9` (Local REST inference server)

### Mobile Client Dependencies (`Maxica-App/package.json`)
* `expo` & `expo-router`
* `react-native`
* `expo-camera` / `expo-image-picker`

---

## Folder Organization
```text
Maxica-Project/
├── README.md                          # Project documentation and execution guide
├── requirements.txt                   # Python dependencies
├── notebooks/
│   └── Maxica_YOLOv8_Training.ipynb   # End-to-end Google Colab pipeline (EDA, training, test eval)
├── scripts/
│   ├── merge_kaggle.py                # Reproducible cross-repository dataset merger (seed = 42)
│   ├── audit_dataset.py               # Verifies image integrity, label counts, and Chi-Square stats
│   ├── evaluate_baselines.py          # Computes Majority-Class and Pre-Merge YOLOv8n benchmarks
│   └── plot_distribution.py           # Generates Figure 4.1 class-distribution bar chart
├── dataset/
│   ├── data.yaml                      # Unified 6-class YOLO dataset configuration
│   ├── train/                         # 70% training split (8,995 images; 53,284 objects)
│   │   ├── images/
│   │   └── labels/
│   ├── valid/                         # 20% validation split (2,574 images; 19,392 objects)
│   │   ├── images/
│   │   └── labels/
│   └── test/                          # 10% untouched test split (1,285 images; 3,806 objects)
│       ├── images/
│       └── labels/
├── weights/
│   └── best3.pt                       # Finalized Epoch 41 YOLOv8n model checkpoint (6.2 MB)
├── outputs/
│   ├── PR_curve.png                   # Precision-Recall validation curve
│   ├── F1_curve.png                   # F1-Confidence curve
│   ├── confusion_matrix_normalized.png# Normalized confusion matrix
│   ├── results.png                    # Training and validation loss/mAP curves
│   └── figure_4_1a_class_distribution.png
├── backend/
│   └── yolo_api.py                    # FastAPI local inference server (/predict endpoint)
└── Maxica-App/                        # React Native (Expo Router) mobile frontend
    ├── app/
    │   ├── scan.tsx                   # Camera/gallery capture & 75% confidence gate
    │   └── result.tsx                 # Waste category badge & U.S. EPA handling guidelines
    └── package.json