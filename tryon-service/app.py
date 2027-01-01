"""Fashionable Andaaz evaluation UI for FASHN VTON 1.5.

This runs as a separate Hugging Face Gradio Space. It is not connected to
the public storefront and must remain private/test-only during evaluation.
"""
from __future__ import annotations

import os
import platform
from pathlib import Path

import gradio as gr
import spaces
import torch
from huggingface_hub import hf_hub_download
from PIL import Image

ROOT = Path(__file__).parent
WEIGHTS = ROOT / "weights"
PIPELINE = None

def download_weights() -> None:
    WEIGHTS.mkdir(parents=True, exist_ok=True)
    dwpose = WEIGHTS / "dwpose"
    dwpose.mkdir(parents=True, exist_ok=True)

    model_path = WEIGHTS / "model.safetensors"
    if not model_path.exists():
        hf_hub_download(
            repo_id="fashn-ai/fashn-vton-1.5",
            filename="model.safetensors",
            local_dir=str(WEIGHTS),
        )

    for filename in ("yolox_l.onnx", "dw-ll_ucoco_384.onnx"):
        target = dwpose / filename
        if not target.exists():
            hf_hub_download(
                repo_id="fashn-ai/DWPose",
                filename=filename,
                local_dir=str(dwpose),
            )

def get_pipeline():
    global PIPELINE
    if PIPELINE is None:
        if not torch.cuda.is_available():
            raise gr.Error("A ZeroGPU allocation is not ready. Please try again shortly.")
        print(f"Python: {platform.python_version()} | Torch: {torch.__version__}")
        download_weights()
        from fashn_vton import TryOnPipeline
        PIPELINE = TryOnPipeline(weights_dir=str(WEIGHTS), device="cuda")
    return PIPELINE

@spaces.GPU(duration=120)
def generate_tryon(
    person_image: Image.Image,
    garment_image: Image.Image,
    category: str,
    garment_photo_type: str,
    steps: int,
    guidance: float,
    seed: int,
) -> Image.Image:
    if person_image is None or garment_image is None:
        raise gr.Error("Please provide both a full-length person photo and a garment photo.")
    person = person_image.convert("RGB")
    garment = garment_image.convert("RGB")
    pipeline = get_pipeline()
    result = pipeline(
        person_image=person,
        garment_image=garment,
        category=category,
        garment_photo_type=garment_photo_type,
        num_samples=1,
        num_timesteps=int(steps),
        guidance_scale=float(guidance),
        seed=int(seed),
        segmentation_free=True,
    )
    if not result.images:
        raise gr.Error("The model did not return an image. Please try another pair of photos.")
    return result.images[0]

with gr.Blocks(title="Fashionable Andaaz — AI Fitting Room") as demo:
    gr.Markdown(
        "# Fashionable Andaaz · AI Fitting Room\n"
        "### FASHN VTON 1.5 — private evaluation prototype\n"
        "Use a consenting adult model photo and an authentic catalogue garment image. "
        "Generated previews are illustrative, not a fit or product-accuracy guarantee."
    )
    with gr.Row():
        with gr.Column():
            person = gr.Image(label="Your full-length photograph", type="pil", sources=["upload"])
        with gr.Column():
            garment = gr.Image(label="Fashionable Andaaz product photograph", type="pil", sources=["upload"])
            with gr.Row():
                category = gr.Dropdown(
                    choices=["one-pieces", "tops", "bottoms"],
                    value="one-pieces",
                    label="Garment category",
                )
                photo_type = gr.Dropdown(
                    choices=["model", "flat-lay"],
                    value="model",
                    label="Product photo type",
                )
    with gr.Accordion("Evaluation settings", open=False):
        steps = gr.Slider(10, 50, value=50, step=5, label="Sampling steps")
        guidance = gr.Slider(1.0, 3.0, value=1.5, step=0.1, label="Guidance scale")
        seed = gr.Number(value=42, precision=0, label="Seed")
    run = gr.Button("Generate try-on preview", variant="primary")
    output = gr.Image(label="Generated preview", type="pil", interactive=False)
    run.click(
        fn=generate_tryon,
        inputs=[person, garment, category, photo_type, steps, guidance, seed],
        outputs=output,
    )
    gr.Markdown(
        "**Privacy reminder:** this Space is for controlled testing only. "
        "Do not upload customer photographs unless the Space is private, access-controlled, "
        "and its data-retention settings have been reviewed."
    )

demo.queue(default_concurrency_limit=1, max_size=5)

if __name__ == "__main__":
    demo.launch()
