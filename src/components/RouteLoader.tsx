import PitchLoader from "@/components/loading/PitchLoader";

/** Suspense fallback while a route chunk downloads. */
export default function RouteLoader() {
  return (
    <div className="relative z-10 flex min-h-[80vh] items-center justify-center">
      <PitchLoader />
    </div>
  );
}
