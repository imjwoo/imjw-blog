# Korean handwriting recognition

Source: https://huggingface.co/Rebeccaaaaaaaa/korean-handwriting-rec
Pinned revision: 5daa70e3889a5bc4a6294ca47c584d387d00b654
Files: inference.onnx -> korean.onnx; model/ppocrv5_korean_dict.txt -> korean.txt
License: Apache-2.0 (see LICENSE). Model author: Rebeccaaaaaaaa / VerifiedIdiot.
Base model and dictionary: PaddlePaddle/PaddleOCR, Apache-2.0, Copyright PaddlePaddle Authors.
Training provenance and AI Hub attribution: this model uses AI Hub datasets built with funding from the Ministry of Science and ICT and support from the National Information Society Agency. No training datasets are redistributed here. See the upstream model card for data-specific terms and evaluation limitations.
Runtime: onnxruntime-web 1.31.1, MIT, Copyright Microsoft Corporation; installed from the pinned npm lockfile and copied during build.
Inference is browser-local. This is a community model; its published benchmark is not a guarantee for a user's handwriting. Korean dictionary includes Latin letters; mixed English may be less accurate than Korean.
