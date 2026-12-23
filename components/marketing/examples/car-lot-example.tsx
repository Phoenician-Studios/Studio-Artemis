import { PlusIcon } from "@heroicons/react/24/outline";
import type { ExampleProps } from "@/components/marketing/examples/example-business";
import { ExampleChip } from "@/components/marketing/examples/example-chip";
import { ExampleFrame } from "@/components/marketing/examples/example-frame";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const cars = [
  {
    name: "2015 Honda Accord",
    price: "$8,900",
    status: "For sale",
    inquiries: 3,
  },
  {
    name: "2017 Ford Escape",
    price: "$10,400",
    status: "Test drive booked",
    inquiries: 5,
  },
  {
    name: "2013 Toyota Tacoma",
    price: "$14,200",
    status: "For sale",
    inquiries: 2,
  },
  { name: "2016 Kia Soul", price: "$7,300", status: "Sold", inquiries: 4 },
] as const;

// Phones have room for two columns, so the status moves under the car's name.
const fromTabletClassName = "hidden sm:table-cell";

export const CarLotExample = ({ className }: ExampleProps) => (
  <ExampleFrame title="A dashboard for a made-up car lot" className={className}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="font-heading text-xl font-bold">Cars on the lot</p>
      <ExampleChip icon={PlusIcon} isPrimary>
        Add a car
      </ExampleChip>
    </div>
    <Table className="text-[15px]">
      <TableHeader>
        <TableRow>
          <TableHead>Car</TableHead>
          <TableHead>Price</TableHead>
          <TableHead className={fromTabletClassName}>Status</TableHead>
          <TableHead className={cn("text-right", fromTabletClassName)}>
            Inquiries
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {cars.map(({ name, price, status, inquiries }) => (
          <TableRow key={name}>
            <TableCell className="font-semibold">
              {name}
              <span className="block text-sm font-normal text-muted-foreground sm:hidden">
                {status}
              </span>
            </TableCell>
            <TableCell className="tabular-nums">{price}</TableCell>
            <TableCell className={fromTabletClassName}>{status}</TableCell>
            <TableCell
              className={cn("text-right tabular-nums", fromTabletClassName)}
            >
              {inquiries}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </ExampleFrame>
);
