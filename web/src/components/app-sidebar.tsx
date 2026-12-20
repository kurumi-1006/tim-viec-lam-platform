'use client';

import Link from 'next/link';
import { ArrowLeftRight } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import type { SidebarNavGroup } from '@/components/app-shared';
import { NavGroup } from '@/components/nav-group';
import { Button } from '@/components/ui/button';
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	useSidebar,
} from '@/components/ui/sidebar';

type AppSidebarProps = {
	navGroups: SidebarNavGroup[];
	activeTab: string;
	switchModeLabel: string;
	canSwitchMode: boolean;
	onNavigate: (tab: string) => void;
	onSwitchMode: () => void;
};

export function AppSidebar({
	navGroups,
	activeTab,
	switchModeLabel,
	canSwitchMode,
	onNavigate,
	onSwitchMode,
}: AppSidebarProps) {
	const { isMobile, setOpenMobile } = useSidebar();
	function handleSwitchMode() {
		onSwitchMode();
		if (isMobile) setOpenMobile(false);
	}

	return (
		<Sidebar collapsible="icon" variant="inset">
			<SidebarHeader className="h-16 justify-center px-3 group-data-[collapsible=icon]:px-0">
				<Link
					className="flex h-12 w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-md px-2.5 text-left text-sm outline-hidden transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
					href="/"
					aria-label="Tìm Việc Làm"
				>
					<BrandLogo
						className="min-w-0 group-data-[collapsible=icon]:size-10 group-data-[collapsible=icon]:shrink-0 group-data-[collapsible=icon]:justify-center"
						markClassName="size-8 rounded-lg"
						wordmarkClassName="group-data-[collapsible=icon]:hidden"
					/>
				</Link>
			</SidebarHeader>
			<SidebarContent className="gap-0">
				{navGroups.map((group) => (
					<NavGroup
						key={group.label}
						{...group}
						activeTab={activeTab}
						onNavigate={onNavigate}
					/>
				))}
			</SidebarContent>
			<SidebarFooter className="p-3 md:hidden">
				<Button
					className="w-full justify-start group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
					data-icon="inline-start"
					disabled={!canSwitchMode}
					onClick={handleSwitchMode}
					size="sm"
					title={switchModeLabel}
					variant="outline"
				>
					<ArrowLeftRight aria-hidden="true" />
					<span className="group-data-[collapsible=icon]:hidden">
						{switchModeLabel}
					</span>
				</Button>
			</SidebarFooter>
		</Sidebar>
	);
}
