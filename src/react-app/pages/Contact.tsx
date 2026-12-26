
import ContactForm from "../components/contact/ContactForm";

export default function ContactPage() {
  const services = [
    ["Report Preparation", "Clear, professionally structured factual reports."],
    ["Document Reconstruction", "Reconstruct and organize existing documents."],
    ["Chronology Preparation", "Arrange records into accurate factual timelines."],
    ["Document Comparison", "Identify differences and inconsistencies."],
    ["Document Revision", "Improve clarity, structure and presentation."],
    ["Confidential Redaction", "Remove designated sensitive information."]
  ];

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 px-5 py-16">
      <header className="max-w-3xl mx-auto text-center mb-12">
        <span className="text-emerald-700 text-sm font-bold tracking-wide">
          PERSONALIZED PROFESSIONAL SERVICES
        </span>
        <h1 className="text-4xl font-bold mt-4 mb-4 text-[#174e82]">
          Professional Document Services
        </h1>
        <p className="text-slate-600 leading-relaxed">
          Professional assistance tailored to your document requirements.
          Submit your request and receive a personalized quotation.
        </p>
      </header>

      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-8 items-start">
        <section className="bg-white rounded-3xl border border-slate-200 p-8">
          <h2 className="text-2xl font-bold text-[#174e82] mb-5">
            How We Can Help
          </h2>

          {services.map(([title, description]) => (
            <div key={title} className="py-4 border-b border-slate-100">
              <h3 className="font-semibold text-emerald-700">{title}</h3>
              <p className="text-sm text-slate-600 mt-1">{description}</p>
            </div>
          ))}

          <p className="text-xs text-slate-500 mt-6">
            Administrative and editorial services.
            Legal advice and representation are not provided.
          </p>
        </section>

        <ContactForm />
      </div>

      <footer className="text-center mt-10 text-sm">
        <a className="text-blue-700 mx-3"
           href="https://www.sonicresume.com/contact">
          General Support
        </a>
        <a className="text-blue-700 mx-3"
           href="https://www.facebook.com/profile.php?id=61585916721060">
          Facebook Community
        </a>
      </footer>
    </main>
  );
}
