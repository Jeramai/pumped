# Pumped

Upscales an image to 4× its size in the browser. The image never leaves the device.

It runs [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (realesr-general-x4v3) with ONNX Runtime Web: WebGPU when the device has a GPU, otherwise multi-threaded WebAssembly. The page cuts the image into tiles, so memory stays flat. Images up to 1 megapixel become 4× larger, images up to 4 megapixels become 2× larger, and a transparent PNG keeps its alpha.

## Model

`public/models/realesr-general-x4v3.onnx` (5 MB) is Qualcomm AI Hub's ONNX export with a dynamic input size. `scripts/model.py` rebuilds it byte for byte (`pip install onnx`, then `python scripts/model.py`).

## License

The code is MIT. Real-ESRGAN is BSD 3-Clause; its notice ships next to the model in `public/models/`.

## Sample photos

All four are CC0 (public domain), from Wikimedia Commons, scaled down to 400 px:

- `portrait.jpg`: [Stockholm man with headphones](https://commons.wikimedia.org/wiki/File:Stockholm_man_with_headphones_(Unsplash).jpg), by Yingchou Han
- `dog.jpg`: [Labrador Retriever](https://commons.wikimedia.org/wiki/File:Labrador_Retriever_(1210559).jpg), by chiemsee2016 on Pixabay
- `chair.jpg`: [Chair](https://commons.wikimedia.org/wiki/File:Chair_MET_DP157042.jpg), by Lockwood de Forest, The Metropolitan Museum of Art
- `plant.jpg`: [Stevia rebaudiana (potted plant)](https://commons.wikimedia.org/wiki/File:Stevia_rebaudiana_(potted_plant).jpg), by Gabriela F. Ruellan

## Development

```sh
bun install
bun run dev
bun run test && bun run typecheck && bun run lint && bun run build && bun run e2e
bun run example   # regenerate the Open Graph image
```
