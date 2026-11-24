import { useState, type FC } from 'react';
import { ChevronDown } from 'lucide-react';
import { useI18n } from '../../hooks/useI18n.ts';
import { Card } from '../../components/ui/Card.tsx';
import { Badge } from '../../components/ui/Badge.tsx';

export const TechnicalFaqSection: FC = () => {
  const { t } = useI18n();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    { q: t.faq.q1, a: t.faq.a1 },
    { q: t.faq.q2, a: t.faq.a2 },
    { q: t.faq.q3, a: t.faq.a3 },
    { q: t.faq.q4, a: t.faq.a4 },
    { q: t.faq.q5, a: t.faq.a5 },
  ];

  const toggle = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section id="faq" className="py-12 md:py-16 border-b border-nd-border bg-nd-bg">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header Block */}
        <div className="max-w-2xl space-y-2">
          <Badge variant="neutral" size="sm">
            TECHNICAL KNOWLEDGE BASE
          </Badge>
          <h2 className="font-heading font-bold text-2xl sm:text-3xl text-nd-text tracking-tight">
            {t.faq.title}
          </h2>
          <p className="text-sm sm:text-base text-nd-text-secondary leading-relaxed">
            {t.faq.subtitle}
          </p>
        </div>

        {/* Accordion List */}
        <div className="max-w-3xl space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <Card
                key={idx}
                variant="surface"
                className="border-nd-border hover:border-nd-border-dark transition-colors overflow-hidden rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => toggle(idx)}
                  className="w-full p-4 sm:p-5 text-start flex items-center justify-between gap-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-nd-forest rounded"
                  aria-expanded={isOpen}
                >
                  <span className="font-heading font-semibold text-sm sm:text-base text-nd-text">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-nd-text-tertiary shrink-0 transition-transform duration-200 ${
                      isOpen ? 'transform rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-4 sm:px-5 pb-4 sm:pb-5 text-xs sm:text-sm text-nd-text-secondary leading-relaxed border-t border-nd-border pt-3">
                    {faq.a}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
};
