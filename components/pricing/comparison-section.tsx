import { CheckIcon } from "@heroicons/react/24/outline";
import { Section, SectionHeading } from "@/components/marketing/section";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  comparisonColumns,
  comparisonRows,
  includedCell,
} from "@/lib/content/pricing";
import { cn } from "@/lib/utils";

const cellClassName = "px-5 py-4 whitespace-normal";
const packageColumnClassName = "bg-secondary";

/** Left out on phones, where the starting point cards cover the same ground. */
export const ComparisonSection = () => (
  <Section
    id="comparison"
    className="hidden md:block"
    containerClassName="flex flex-col gap-8"
  >
    <SectionHeading sectionId="comparison">Side by side</SectionHeading>
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={cellClassName}>
              <span className="sr-only">Part</span>
            </TableHead>
            {comparisonColumns.map((column, index) => (
              <TableHead
                key={column}
                className={cn(
                  cellClassName,
                  "font-heading text-base font-bold text-foreground",
                  index === 0 && packageColumnClassName,
                )}
              >
                {column}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {comparisonRows.map(({ name, cells }) => (
            <TableRow key={name} className="hover:bg-transparent">
              <TableHead
                scope="row"
                className={cn(
                  cellClassName,
                  "h-auto text-base font-semibold text-foreground",
                )}
              >
                {name}
              </TableHead>
              {cells.map((cell, index) => (
                <TableCell
                  key={comparisonColumns[index]}
                  className={cn(
                    cellClassName,
                    index === 0 && packageColumnClassName,
                  )}
                >
                  {cell === includedCell ? <IncludedMark /> : cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  </Section>
);

const IncludedMark = () => (
  <span className="flex items-center gap-2 font-semibold text-primary">
    <CheckIcon aria-hidden="true" className="size-4.5 stroke-2" />
    {includedCell}
  </span>
);
