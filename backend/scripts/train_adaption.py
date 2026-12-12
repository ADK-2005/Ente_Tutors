"""Utility script to upload seed datasets to Adaption, index for file_search, and trigger AutoScientist."""

from __future__ import annotations

import os
import time
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

try:
    from adaption import Adaption
except ImportError as exc:  # pragma: no cover
    raise SystemExit("Please install the adaption SDK first: pip install adaption") from exc


ROOT_DIR = Path(__file__).resolve().parents[2]
LEAVE_CSV = ROOT_DIR / "data" / "seed_leave_rules.csv"
HANDOVER_CSV = ROOT_DIR / "data" / "seed_handover_plans.csv"


def main() -> None:
    api_key = os.getenv("ADAPTION_API_KEY", "").strip()
    if not api_key:
        raise SystemExit("Missing ADAPTION_API_KEY in environment or backend/.env")

    client = Adaption(api_key=api_key)

    handover_id = os.getenv("ADAPTION_HANDOVER_DATASET_ID", "").strip()
    if handover_id:
        print(f"1-2. Using existing ADAPTION_HANDOVER_DATASET_ID from env: {handover_id}")
    else:
        print(f"1. Uploading handover plans dataset: {HANDOVER_CSV}")
        handover_ds = client.datasets.upload_file(str(HANDOVER_CSV))
        handover_id = getattr(handover_ds, "dataset_id", None) or getattr(handover_ds, "id", None)
        print(f"   -> Handover dataset ID: {handover_id}")

        print("2. Indexing handover plans for file_search...")
        client.datasets.index(
            dataset_id=handover_id,
            text_columns=["grade", "subject", "chapter", "warm_up", "core_activity", "exit_ticket"],
        )

        for attempt in range(30):
            idx_status = client.datasets.get_retrieval_index(handover_id)
            status = getattr(idx_status, "status", "unknown")
            print(f"   -> Retrieval index status ({attempt + 1}/30): {status}")
            if status == "succeeded":
                break
            if status == "failed":
                raise RuntimeError("Handover retrieval indexing failed.")
            time.sleep(3)

    leave_id = os.getenv("ADAPTION_LEAVE_DATASET_ID", "").strip()
    if leave_id:
        print(f"3. Using existing ADAPTION_LEAVE_DATASET_ID from env: {leave_id}")
    else:
        print(f"3. Uploading leave rules dataset: {LEAVE_CSV}")
        leave_ds = client.datasets.upload_file(
            str(LEAVE_CSV),
            processing_mode="raw",
            column_mapping={"prompt": "prompt", "completion": "completion"},
        )
        leave_id = getattr(leave_ds, "dataset_id", None) or getattr(leave_ds, "id", None)
        print(f"   -> Leave rules dataset ID: {leave_id}")

        print("   -> Waiting for leave rules dataset processing to complete...")
        client.datasets.wait_for_completion(leave_id)

    print("4. Launching AutoScientist training/evaluation run...")
    run = client.autoscientist.create(
        dataset_id=leave_id,
        target_win_rate=0.85,
        augmentation_domain_rows=1000,   # Synthetic Indian school leave-parsing rows
        augmentation_general_rows=400,   # General diversity rows to prevent overfitting
        max_iterations=2,                # Keeps runtime fast for the hackathon window
    )
    run_id = getattr(run, "id", None) or getattr(run, "run_id", None)
    print(f"   -> AutoScientist Run ID: {run_id}")
    print("\nDone! Add this to backend/.env and Render environment variables:")
    print(f"ADAPTION_HANDOVER_DATASET_ID={handover_id}")


if __name__ == "__main__":
    main()
