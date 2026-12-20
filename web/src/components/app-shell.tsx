'use client';

import type { ReactNode } from 'react';
import type { SidebarNavGroup } from '@/components/app-shared';
import { AppHeader } from '@/components/app-header';
import { AppSidebar } from '@/components/app-sidebar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';

type AppShellProps = {
	children: ReactNode;
	navGroups: SidebarNavGroup[];
	activeTab: string;
	pageTitle: string;
	pageDescription: string;
	roleLabel: string | null;
	switchModeLabel: string;
	toggleSidebarLabel: string;
	displayName: string;
	email: string;
	logoutLabel: string;
	canSwitchMode: boolean;
	onNavigate: (tab: string) => void;
	onSwitchMode: () => void;
	onLogout: () => void;
};

export function AppShell({
	children,
	navGroups,
	activeTab,
	pageTitle,
	pageDescription,
	roleLabel,
	switchModeLabel,
	toggleSidebarLabel,
	displayName,
	email,
	logoutLabel,
	canSwitchMode,
	onNavigate,
	onSwitchMode,
	onLogout,
}: AppShellProps) {
	return (
		<div className="h-svh flex-1 overflow-hidden bg-background">
			<SidebarProvider className="relative h-svh overflow-hidden">
				<AppSidebar
					navGroups={navGroups}
					activeTab={activeTab}
					switchModeLabel={switchModeLabel}
					canSwitchMode={canSwitchMode}
					onNavigate={onNavigate}
					onSwitchMode={onSwitchMode}
				/>
				<SidebarInset className="min-w-0 md:peer-data-[variant=inset]:ml-0">
					<AppHeader
						pageTitle={pageTitle}
						pageDescription={pageDescription}
						roleLabel={roleLabel}
						toggleSidebarLabel={toggleSidebarLabel}
						displayName={displayName}
						email={email}
						logoutLabel={logoutLabel}
						switchModeLabel={switchModeLabel}
						canSwitchMode={canSwitchMode}
						onSwitchMode={onSwitchMode}
						onLogout={onLogout}
					/>
					<div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-6">
						{children}
					</div>
				</SidebarInset>
			</SidebarProvider>
		</div>
	);
}
