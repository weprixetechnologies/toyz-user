export default function ProductDetailLoading() {
  return (
    <div className="bg-white font-sans text-[#17202A] pb-12 animate-pulse">
      {/* Breadcrumb Skeleton */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2">
          <div className="h-3 w-12 bg-gray-200 rounded" />
          <div className="h-3 w-2 bg-gray-200 rounded" />
          <div className="h-3 w-20 bg-gray-200 rounded" />
          <div className="h-3 w-2 bg-gray-200 rounded" />
          <div className="h-3 w-40 bg-gray-200 rounded" />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:items-start">
          {/* LEFT: Image Gallery Skeleton */}
          <div className="lg:col-span-6 flex gap-4">
            <div className="flex flex-col gap-2 w-16 md:w-20">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="bg-gray-100 rounded-lg aspect-square w-full" />
              ))}
            </div>
            <div className="flex-1 bg-gray-100 rounded-2xl aspect-square w-full" />
          </div>

          {/* RIGHT: Details Skeleton */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="h-8 bg-gray-200 rounded-lg w-4/5" />
            <div className="h-6 bg-gray-100 rounded w-36" />
            <div className="space-y-2">
              <div className="h-4 bg-gray-100 rounded w-full" />
              <div className="h-4 bg-gray-100 rounded w-5/6" />
            </div>
            <div className="h-4 bg-gray-100 rounded w-2/3 border-b border-gray-100 pb-6" />
            <div className="h-10 bg-gray-200 rounded-lg w-48 mt-2" />
            <div className="flex gap-3 mt-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="w-16 h-16 bg-gray-100 rounded-xl" />
              ))}
            </div>
            <div className="flex items-center gap-4 mt-4">
              <div className="h-10 w-28 bg-gray-200 rounded-lg" />
              <div className="h-5 w-32 bg-gray-100 rounded" />
            </div>
            <div className="grid grid-cols-2 gap-4 mt-4">
              <div className="h-12 bg-gray-200 rounded-lg" />
              <div className="h-12 bg-gray-200 rounded-lg" />
            </div>
            <div className="h-32 bg-gray-100 rounded-xl mt-4" />
          </div>
        </div>
      </div>
    </div>
  );
}
