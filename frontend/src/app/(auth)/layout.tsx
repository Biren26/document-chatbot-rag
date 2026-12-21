import { FileText, Quote, ShieldCheck } from "lucide-react";

import { Brand } from "@/components/ui";

const highlights = [
  {
    icon: FileText,
    title: "Bring your own documents",
    text: "Upload PDF, Word or text files and ask about them in plain language.",
  },
  {
    icon: Quote,
    title: "Answers you can check",
    text: "Every answer cites the passages it came from, so you can verify it.",
  },
  {
    icon: ShieldCheck,
    title: "Private to your account",
    text: "Only you can see, search or ask about the documents you upload.",
  },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-indigo-600 p-12 text-white lg:flex">
        <span className="text-lg font-semibold">DocChat</span>

        <div className="max-w-md space-y-8">
          <h2 className="text-3xl leading-tight font-semibold">
            Ask your documents anything.
          </h2>
          <ul className="space-y-6">
            {highlights.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="mt-1 text-sm text-indigo-100">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-indigo-200">
          Retrieval-augmented answers from your own files.
        </p>
      </aside>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <Brand className="mb-8 text-lg lg:hidden" />
          {children}
        </div>
      </main>
    </div>
  );
}
