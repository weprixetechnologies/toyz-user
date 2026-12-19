import ProductsApiViewer from './ProductsApiViewer';

export const metadata = {
  title: 'Products API (JSON) | Provoke',
  description: 'Inspect the live Provoke List Products and Product Detail API responses in JSON format.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ProductsApiPage() {
  return <ProductsApiViewer />;
}
