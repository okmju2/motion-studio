from __future__ import annotations

"""damaged_apple 파일명의 YOLO 라벨 class id를 1로 바꾸는 변환 도구입니다.

###############################################################################
# 변환 규칙
###############################################################################
#
# 현재 데이터셋은 파일명으로 정상/손상 사과가 구분되어 있습니다.
#
#   apple--...jpg          -> 정상 사과 -> class id 0
#   damaged_apple--...jpg  -> 손상 사과 -> class id 1
#
# YOLO 라벨 txt 파일의 한 줄은 아래 형식입니다.
#
#   class_id x_center y_center width height
#
# 이 스크립트는 `damaged_apple--*.txt` 파일의 각 줄 첫 숫자만 1로 바꿉니다.
# 좌표값은 건드리지 않습니다.
#
# 안전장치:
#   - 실행 전 label_backups 폴더에 원본 라벨을 백업합니다.
#   - 이미 class id가 1이면 그대로 둡니다.
###############################################################################
"""

import argparse
import shutil
from datetime import datetime
from pathlib import Path
from typing import Iterable, List

from yolo_cls_utils import print_title, resolve_from_root


DEFAULT_DATASET = "data/Apple_Detection.v1i.yolov8"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Convert damaged_apple YOLO labels from class 0 to class 1."
    )
    parser.add_argument("--dataset", default=DEFAULT_DATASET)
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args()


def damaged_label_files(dataset: Path) -> Iterable[Path]:
    """train/valid/test labels 폴더에서 damaged_apple 라벨 파일을 찾습니다."""
    for split in ("train", "valid", "test"):
        label_dir = dataset / split / "labels"
        if not label_dir.exists():
            continue
        yield from sorted(label_dir.glob("damaged_apple--*.txt"))


def convert_label_text(text: str) -> str:
    """라벨 텍스트의 각 줄 첫 값을 1로 바꿉니다."""
    converted_lines: List[str] = []
    for line in text.splitlines():
        if not line.strip():
            converted_lines.append(line)
            continue

        parts = line.split()
        if len(parts) < 2:
            converted_lines.append(line)
            continue

        parts[0] = "1"
        converted_lines.append(" ".join(parts))

    trailing_newline = "\n" if text.endswith("\n") else ""
    return "\n".join(converted_lines) + trailing_newline


def backup_file(dataset: Path, label_path: Path, backup_root: Path) -> None:
    """라벨 파일을 데이터셋 기준 상대 경로 그대로 백업합니다."""
    relative = label_path.relative_to(dataset)
    target = backup_root / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(label_path, target)


def main() -> None:
    args = parse_args()
    dataset = resolve_from_root(args.dataset).resolve()
    if not dataset.exists():
        raise SystemExit(f"Dataset does not exist: {dataset}")

    labels = list(damaged_label_files(dataset))
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_root = dataset / "label_backups" / f"before_damaged_class_1_{timestamp}"

    print_title("Convert damaged_apple labels")
    print(f"Dataset : {dataset}")
    print(f"Labels  : {len(labels)}")
    print(f"Dry run : {args.dry_run}")
    if not args.dry_run:
        print(f"Backup  : {backup_root}")
    print()

    changed_files = 0
    changed_lines = 0

    for label_path in labels:
        original = label_path.read_text(encoding="utf-8")
        converted = convert_label_text(original)
        if converted == original:
            continue

        changed_files += 1
        for before, after in zip(original.splitlines(), converted.splitlines()):
            if before != after:
                changed_lines += 1

        if not args.dry_run:
            backup_file(dataset, label_path, backup_root)
            label_path.write_text(converted, encoding="utf-8")

    print(f"Changed files: {changed_files}")
    print(f"Changed lines: {changed_lines}")
    if args.dry_run:
        print("No files were modified.")


if __name__ == "__main__":
    main()
