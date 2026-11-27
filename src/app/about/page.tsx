import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal-page';
import { OPERATOR } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'About',
  description: 'How Pumped keeps your images private, and the model it uses.',
};

export default function About() {
  return (
    <LegalPage title="About">
      <h2>Privacy</h2>
      <p>
        Pumped makes your image larger in your browser. Your image never leaves your device, and nobody receives it.
        The site has no accounts, no analytics and no cookies.
      </p>
      <p>
        The first time you upscale an image, your browser downloads the AI model from this site. Your browser keeps the
        model, so later visits do not download it again.
      </p>
      <h2>Model</h2>
      <p>
        Pumped uses{' '}
        <a href="https://github.com/xinntao/Real-ESRGAN" target="_blank" rel="noopener">
          Real-ESRGAN
        </a>{' '}
        (realesr-general-x4v3) by Xintao Wang and others, under the BSD 3-Clause license, in the ONNX export from{' '}
        <a href="https://huggingface.co/qualcomm/Real-ESRGAN-General-x4v3" target="_blank" rel="noopener">
          Qualcomm AI Hub
        </a>
        . Pumped is a free, personal project by {OPERATOR}, with no ads and no paid features.
      </p>
      <p>
        It runs the model with{' '}
        <a href="https://onnxruntime.ai" target="_blank" rel="noopener">
          ONNX Runtime Web
        </a>
        , on WebGPU when your device supports it, otherwise on WebAssembly.
      </p>
    </LegalPage>
  );
}
