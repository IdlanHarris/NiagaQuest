export default function ReferencesPage() {
  return (
    <main className="min-h-screen bg-[#42478B] px-4 py-10 text-[#F3EFE6] sm:px-6">
      <section className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-[#777DB5] bg-[#292D62] shadow-2xl">
        <header className="border-b border-[#777DB5] bg-[#363B78] p-6 sm:p-8">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#E3C9F2]">NiagaQuest · Learning Resources</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight">Business References</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#E5E2F2]">
            Sources and case-study references related to the business scenarios will be listed here.
          </p>
        </header>
        <div className="p-6 sm:p-8">
          <div className="rounded-xl border border-dashed border-[#A99BCB] bg-[#363B78] px-5 py-10 text-center">
            <div className="text-3xl" aria-hidden="true">▤</div>
            <h2 className="mt-3 text-lg font-bold text-white">No references added yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#E5E2F2]">
              This page is ready for business citations, articles and other learning sources. Reference links will be added here later.
            </p>
          </div>
          <a href="/game" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#9864C8] px-5 py-3 text-sm font-black text-white transition hover:bg-[#A977D5] focus:outline-none focus:ring-2 focus:ring-[#E8CFF7]">
            Return to Game
          </a>
        </div>
      </section>
    </main>
  );
}
