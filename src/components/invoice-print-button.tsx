'use client';
import { Button } from '@/components/ui';
export function InvoicePrintButton() { return <Button onClick={() => window.print()}>Download / Print PDF</Button>; }
