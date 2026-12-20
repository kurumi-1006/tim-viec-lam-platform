import type { LucideIcon } from 'lucide-react';
import { CircleAlert, Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

type StatePanelProps = {
	title: string;
	description: string;
	action?: ReactNode;
	icon?: LucideIcon;
};

function StatePanel({ title, description, action, icon: Icon }: StatePanelProps) {
	return (
		<section className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center" aria-live="polite">
			{Icon && <span className="mb-4 grid size-12 place-items-center rounded-full bg-muted text-muted-foreground"><Icon aria-hidden="true" className="size-5" /></span>}
			<h2 className="text-base font-semibold text-foreground">{title}</h2>
			<p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{description}</p>
			{action && <div className="mt-5">{action}</div>}
		</section>
	);
}

export function ErrorState(props: StatePanelProps) {
	return <div role="alert"><StatePanel {...props} icon={props.icon ?? CircleAlert} /></div>;
}

export function EmptyState(props: StatePanelProps) {
	return <StatePanel {...props} icon={props.icon ?? Inbox} />;
}
