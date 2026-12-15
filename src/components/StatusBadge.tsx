import { statusMeta } from '../data';
import type { Status } from '../types';

export default function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`badge ${status}`} title={statusMeta[status].hint}>
      <i /> {statusMeta[status].label}
    </span>
  );
}
