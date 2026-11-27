import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Upscaler } from '@/components/upscaler';

const STEPS = [
  'Drop an image on this page, paste it, or select Upload image.',
  'Pumped makes the image 4× larger in your browser. Your image stays on your device.',
  'Zoom in to compare the result with the original, then download it.',
];

const FAQS = [
  {
    question: 'Is it free?',
    answer: 'Yes. There is no account, no watermark and no limit on the number of images.',
  },
  {
    question: 'Does my image leave my device?',
    answer:
      'No. The AI model runs in your browser. The first visit downloads the 5 MB model once, and your browser keeps it for the next visit.',
  },
  {
    question: 'How large can the image be?',
    answer:
      'Images up to 1 megapixel, for example 1024 × 1024, become 4× larger. Images up to 4 megapixels become 2× larger. PNG, JPEG, WebP, GIF, BMP and AVIF files up to 25 MB.',
  },
];

const schema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map(({ question, answer }) => ({
    '@type': 'Question',
    name: question,
    acceptedAnswer: { '@type': 'Answer', text: answer },
  })),
};

export default function Home() {
  return (
    <>
      <div className="app">
        <SiteHeader />
        <Upscaler />
      </div>
      <section className="gutter" aria-labelledby="how-to">
        <div className="copy">
          <h2 id="how-to">How to upscale an image</h2>
          <ol>
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <h2>Questions</h2>
          {FAQS.map(({ question, answer }) => (
            <div key={question} className="contents">
              <h3>{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </div>
      </section>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    </>
  );
}
