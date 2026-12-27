function Spinner() {
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-3 p-4">
      <span aria-hidden="true" className="h-7 w-7 rounded-full border-4 border-current border-r-transparent motion-safe:animate-spin" />
      <span>Loading...</span>
    </div>
  );
}

export default Spinner;
