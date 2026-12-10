import { CircleAlert, Inbox, LoaderCircle, type LucideIcon } from 'lucide-react';

export function PageHeading({ icon: Icon, title, children }: {
  icon: LucideIcon; title: string; children: React.ReactNode;
}) {
  return (
    <header className="page-heading">
      <div className="icon-box"><Icon /></div>
      <div><h1>{title}</h1><p>{children}</p></div>
    </header>
  );
}

export function Metric({ icon: Icon, title, value, unit, tone = 'teal', detail }: {
  icon: LucideIcon; title: string; value: number | null | undefined; unit: string;
  tone?: 'teal' | 'blue' | 'orange' | 'violet'; detail?: string;
}) {
  return (
    <div className={'kpi ' + tone}>
      <span className="icon-box"><Icon size={23} /></span>
      <div><span>{title}</span>
        <div className="value"><b>{value?.toLocaleString('en-US') ?? '–'}</b> {unit}
          {detail && <strong>{detail}</strong>}
        </div>
      </div>
    </div>
  );
}

export function Notice({ error, loading, children }: {
  error?: string; loading?: boolean; children?: React.ReactNode;
}) {
  const Icon = error ? CircleAlert : loading ? LoaderCircle : Inbox;
  return (
    <div className={'notice' + (error ? ' err' : '')} role={error ? 'alert' : 'status'}>
      <Icon className={!error && loading ? 'spin' : ''} size={23} />
      {error || (loading ? 'กำลังโหลดข้อมูล…' : children)}
    </div>
  );
}
