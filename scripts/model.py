"""Rebuilds public/models/realesr-general-x4v3.onnx from Qualcomm AI Hub's export. Needs `pip install onnx`."""
import hashlib, io, sys, urllib.request, zipfile
import onnx

URL = 'https://qaihub-public-assets.s3.us-west-2.amazonaws.com/qai-hub-models/models/real_esrgan_general_x4v3/releases/v0.67.0/real_esrgan_general_x4v3-onnx-float.zip'
OUT = 'public/models/realesr-general-x4v3.onnx'

archive = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(URL).read()))
folder = sys.argv[1] if len(sys.argv) > 1 else 'build/model'
archive.extractall(folder)
graph = next(name for name in archive.namelist() if name.endswith('.onnx'))
model = onnx.load(f'{folder}/{graph}', load_external_data=True)
# The export fixes the input at 128 x 128; the graph has no reshape, so any size works.
# Shared names would tell ONNX Runtime the output is as large as the input.
for tensor, suffix in [(model.graph.input[0], ''), (model.graph.output[0], '_x4')]:
    dims = tensor.type.tensor_type.shape.dim
    dims[2].dim_param, dims[3].dim_param = f'height{suffix}', f'width{suffix}'
del model.graph.value_info[:]
onnx.save(model, OUT)
print(OUT, hashlib.sha256(open(OUT, 'rb').read()).hexdigest())
