from __future__ import annotations

"""사과 Detection 데이터셋과 얼굴 Detection 데이터셋을 3클래스로 병합합니다.

###############################################################################
# 새 통합 클래스
###############################################################################
#
#   0 = apple
#   1 = damaged_apple
#   2 = human_face
#
###############################################################################
# 입력 데이터셋
###############################################################################
#
# 사과 데이터셋:
#   data/Apple_Detection.v1i.yolov8
#   0 = apple
#   1 = damaged_apple
#
# 얼굴 데이터셋:
#   data/human_face_Detection_yolov8
#   0 = with_mask
#   1 = without_mask
#   2 = mask_weared_incorrect
#
###############################################################################
# 병합 규칙
###############################################################################
#
# 사과 라벨:
#   0 -> 0
#   1 -> 1
#
# 얼굴 라벨:
#   0 -> 2
#   1 -> 2
#   2 -> 2
#
# 즉 마스크 착용 여부는 버리고, 모든 얼굴 박스를 human_face로 합칩니다.
###############################################################################
"""

import argparse
import shutil
from pathlib import Path
from typing import Dict, Iterable, List, Tuple

from yolo_cls_utils import print_title, resolve_from_root


DEFAULT_APPLE = "data/Apple_Detection.v1i.yolov8"
DEFAULT_FACE = "data/human_face_Detection_yolov8"
DEFAULT_OUTPUT = "data/apple_face_Detection_yolov8"
CLASS_NAMES = ["apple", "damaged_apple", "human_face"]
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Merge apple and human face YOLO datasets into 3 classes."
    )
    parser.add_argument("--apple", default=DEFAULT_APPLE)
    parser.add_argument("--face", default=DEFAULT_FACE)
    parser.add_argument("--output", default=DEFAULT_OUTPUT)
    parser.add_argument("--overwrite", action="store_true")
    return parser.parse_args()


def split_exists(dataset: Path, split: str) -> bool:
    return (dataset / split / "images").exists() and (dataset / split / "labels").exists()


def image_files(dataset: Path, split: str) -> List[Path]:
    image_dir = dataset / split / "images"
    if not image_dir.exists():
        return []
    return sorted(
        path
        for path in image_dir.iterdir()
        if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
    )


def label_for_image(dataset: Path, split: str, image_path: Path) -> Path:
    return dataset / split / "labels" / f"{image_path.stem}.txt"


def remap_label_text(label_path: Path, class_map: Dict[int, int]) -> Tuple[str, int]:
    """라벨 파일의 class id를 class_map 기준으로 바꿉니다."""
    if not label_path.exists():
        return "", 0

    lines: List[str] = []
    box_count = 0
    for raw_line in label_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line:
            continue

        parts = line.split()
        if len(parts) != 5:
            raise ValueError(f"Invalid YOLO label line in {label_path}: {raw_line}")

        old_class_id = int(float(parts[0]))
        if old_class_id not in class_map:
            raise ValueError(f"Unexpected class id {old_class_id} in {label_path}")

        parts[0] = str(class_map[old_class_id])
        lines.append(" ".join(parts))
        box_count += 1

    return "\n".join(lines) + ("\n" if lines else ""), box_count


def copy_dataset_split(
    source: Path,
    output: Path,
    split: str,
    prefix: str,
    class_map: Dict[int, int],
) -> Tuple[int, int]:
    """한 데이터셋의 split을 출력 데이터셋으로 복사하며 라벨 id를 변환합니다."""
    images = image_files(source, split)
    if not images:
        return 0, 0

    out_images = output / split / "images"
    out_labels = output / split / "labels"
    out_images.mkdir(parents=True, exist_ok=True)
    out_labels.mkdir(parents=True, exist_ok=True)

    image_count = 0
    box_count = 0
    for image_path in images:
        new_stem = f"{prefix}_{image_path.stem}"
        new_image_name = f"{new_stem}{image_path.suffix.lower()}"
        new_label_name = f"{new_stem}.txt"

        shutil.copy2(image_path, out_images / new_image_name)

        label_path = label_for_image(source, split, image_path)
        label_text, labels_in_file = remap_label_text(label_path, class_map)
        (out_labels / new_label_name).write_text(label_text, encoding="utf-8")

        image_count += 1
        box_count += labels_in_file

    return image_count, box_count


def write_data_yaml(output: Path) -> None:
    yaml_text = "\n".join(
        [
            f"path: {output.resolve().as_posix()}",
            "train: train/images",
            "val: valid/images",
            "test: test/images",
            "",
            f"nc: {len(CLASS_NAMES)}",
            f"names: {CLASS_NAMES!r}",
            "",
        ]
    )
    (output / "data.yaml").write_text(yaml_text, encoding="utf-8")
    (output / "data_local.yaml").write_text(yaml_text, encoding="utf-8")


def merge_datasets(apple: Path, face: Path, output: Path, overwrite: bool) -> None:
    if not apple.exists():
        raise SystemExit(f"Apple dataset does not exist: {apple}")
    if not face.exists():
        raise SystemExit(f"Face dataset does not exist: {face}")

    if output.exists():
        if not overwrite:
            raise SystemExit(
                f"Output folder already exists: {output}\n"
                "Use --overwrite to rebuild it."
            )
        shutil.rmtree(output)

    print_title("Merge apple and face datasets")
    print(f"Apple : {apple}")
    print(f"Face  : {face}")
    print(f"Output: {output}")
    print(f"Names : {CLASS_NAMES}")
    print()

    totals: Dict[str, Tuple[int, int]] = {}
    for split in ("train", "valid", "test"):
        apple_images, apple_boxes = copy_dataset_split(
            apple,
            output,
            split,
            "apple",
            {0: 0, 1: 1},
        )
        face_images, face_boxes = copy_dataset_split(
            face,
            output,
            split,
            "face",
            {0: 2, 1: 2, 2: 2},
        )
        totals[split] = (apple_images + face_images, apple_boxes + face_boxes)
        print(
            f"{split:<5} images={totals[split][0]:4d} boxes={totals[split][1]:5d} "
            f"(apple images={apple_images:3d}, face images={face_images:3d})"
        )

    write_data_yaml(output)
    print()
    print(f"Data yaml: {output / 'data.yaml'}")


def main() -> None:
    args = parse_args()
    apple = resolve_from_root(args.apple).resolve()
    face = resolve_from_root(args.face).resolve()
    output = resolve_from_root(args.output).resolve()
    merge_datasets(apple, face, output, args.overwrite)


if __name__ == "__main__":
    main()
