import ProductsApiViewer from './ProductsApiViewer';

export const metadata = {
  title: 'List Products API (JSON) | Provoke',
  description: 'Inspect the live Provoke List Products API response in JSON format.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ProductsApiPage() {
  return <ProductsApiViewer />;
}
