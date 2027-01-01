---
title: Fashionable Andaaz — FASHN VTON Prototype
emoji: 👗
colorFrom: pink
colorTo: yellow
sdk: gradio
sdk_version: 6.3.0
python_version: 3.10
app_file: app.py
pinned: false
license: apache-2.0
suggested_hardware: zero
short_description: Private evaluation prototype for Indian ethnic-wear virtual try-on
---

# Fashionable Andaaz — FASHN VTON 1.5 prototype

This is a **separate evaluation service**, not the live store integration. It accepts a customer/person image and a Fashionable Andaaz garment image, then returns one generated preview.

## Model and use

- FASHN VTON 1.5, Apache-2.0 model release: https://github.com/fashn-AI/fashn-vton-1.5
- Model card: https://huggingface.co/fashn-ai/fashn-vton-1.5
- Inference needs a GPU (the model card reports about 8 GB VRAM); this Space is configured for Hugging Face ZeroGPU.
- This demo defaults to `one-pieces` and `model` garment-photo type because our current catalogue images generally show the full outfit on a model. Test other categories and garment-photo types where appropriate.

## Create the Space

1. Sign in to Hugging Face.
2. Create a **new Space** and choose **Gradio**.
3. Set the Space visibility to **Private** for initial testing, if your account/hardware plan allows it.
4. Choose **ZeroGPU** hardware (not CPU Basic).
5. Upload `app.py`, `requirements.txt`, and this README to the Space root.
6. Wait for the build to finish, then test with a consenting adult model photo and one of our actual catalogue images.

If private ZeroGPU hosting is not available on the account, do not test with real customer photographs in a public Space. Use synthetic/test images only until we have a private deployment and approved data handling.

## Test protocol for Fashionable Andaaz

Use the same person photo and the same garment photo for each model. Save outputs locally and compare:
- garment colour and print fidelity;
- embroidery and neckline/sleeve details;
- dupatta placement and visibility;
- preservation of face, body shape, pose and hands;
- generation time, failure rate and output resolution.

The model's published output is 576 × 864 and its model card notes limitations around body-shape preservation and garment transitions. A generated preview is not a guarantee of fit, size, drape or exact product appearance.

## Privacy and launch safeguards

This is an evaluation demo only. Do not put customer photographs through a public Space. Before production integration:
- use a private, access-controlled inference endpoint;
- route requests through the Cloudflare Worker (never expose a Hugging Face token in browser JavaScript);
- add upload consent, file validation, rate limiting and abuse protection;
- ensure uploaded images and generated results are deleted promptly and are not logged or retained for training;
- publish a clear photo-processing/privacy notice and obtain explicit consent.

No customer-facing AI try-on is enabled by this prototype.
