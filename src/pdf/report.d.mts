import type { Review } from '../ClientReview';
export type ReportRow = Review & {
  id: string; intervention_date: string; client_name: string; address: string; description: string;
};
export function makeReport(row: ReportRow, photos: { blob: Blob }[], acknowledgement: string): Promise<Uint8Array<ArrayBuffer>>;
