'use client';

import { ArrowLeftRight } from 'lucide-react';
import { AppBreadcrumbs } from '@/components/app-breadcrumbs';
import { CustomSidebarTrigger } from '@/components/custom-sidebar-trigger';
import { NavUser } from '@/components/nav-user';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

type AppHeaderProps = {
	pageTitle: string;
	pageDescription: string;
	roleLabel: string | null;
	toggleSidebarLabel: string;
	displayName: string;
	email: string;
	logoutLabel: string;
	switchModeLabel: string;
	canSwitchMode: boolean;
	onSwitchMode: () => void;
	onLogout: () => void;
};

export function AppHeader({
	pageTitle,
	pageDescription,
	roleLabel,
	toggleSidebarLabel,
	displayName,
	email,
	logoutLabel,
	switchModeLabel,
	canSwitchMode,
	onSwitchMode,
	onLogout,
}: AppHeaderProps) {
	return (
		<header className="sticky top-0 z-50 flex min-h-16 shrink-0 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur md:px-8">
			<div className="flex min-w-0 items-center gap-3">
				<CustomSidebarTrigger label={toggleSidebarLabel} />
				<Separator className="h-5" orientation="vertical" />
				<div className="min-w-0">
					<div className="flex min-w-0 items-center gap-2">
						<AppBreadcrumbs page={{ title: pageTitle }} />
						{roleLabel && (
							<Badge className="shrink-0 text-[10px] sm:text-xs" variant="secondary">
								{roleLabel}
							</Badge>
						)}
					</div>
					<p className="max-w-[min(55vw,36rem)] truncate text-xs text-muted-foreground">
						{pageDescription}
					</p>
				</div>
			</div>
			<div className="flex shrink-0 items-center gap-2">
				<Button
					aria-label={switchModeLabel}
					className="hidden sm:inline-flex"
					data-icon="inline-start"
					disabled={!canSwitchMode}
					onClick={onSwitchMode}
					size="sm"
					variant="outline"
				>
					<ArrowLeftRight aria-hidden="true" />
					{switchModeLabel}
				</Button>
				<NavUser
					displayName={displayName}
					email={email}
					logoutLabel={logoutLabel}
					onLogout={onLogout}
				/>
			</div>
		</header>
	);
}
