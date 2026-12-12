"""Read the portable dataset using only Python 3's standard library."""
import argparse
import json
import sys
from pathlib import Path


def load():
    return json.loads(Path(__file__).with_name("dataset.json").read_text(encoding="utf-8"))


def select(data, task_id, method_id=None, *, include_supplements=False):
    task = data["tasks"].get(task_id)
    if task is None:
        raise ValueError(f"没有任务 {task_id}，可选 {', '.join(data['tasks'])}")
    if method_id is None:
        return [
            {k: m[k] for k in ("id", "name", "scope", "use_when")}
            for m in data["methods"].values()
            if m["task_id"] == task_id and (include_supplements or m["scope"] == "full")
        ]
    method = data["methods"].get(method_id)
    if method is None or method["task_id"] != task_id:
        raise ValueError(f"任务 {task_id} 中没有方法 {method_id}")
    if method["scope"] != "full" and not include_supplements:
        raise ValueError(f"{method_id} 是局部补充。需要单独使用时加 --include-supplements")
    return {"task": task, "method": method}


def main():
    parser = argparse.ArgumentParser(description="列出可选方法，或读取一个任务和一张方法卡。")
    parser.add_argument("task", type=str.upper, help="W、P 或 S")
    parser.add_argument("method", nargs="?", type=str.upper, help="如 W2、P2 或 S2")
    parser.add_argument("--include-supplements", action="store_true", help="允许使用局部补充")
    args = parser.parse_args()
    try:
        result = select(load(), args.task, args.method, include_supplements=args.include_supplements)
    except ValueError as exc:
        parser.error(str(exc))
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
