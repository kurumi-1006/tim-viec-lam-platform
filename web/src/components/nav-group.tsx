'use client';

import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from '@/components/ui/sidebar';
import type { SidebarNavGroup } from '@/components/app-shared';

export function NavGroup({
	label,
	items,
	activeTab,
	onNavigate,
}: SidebarNavGroup & {
	activeTab: string;
	onNavigate: (tab: string) => void;
}) {
	const { isMobile, setOpenMobile } = useSidebar();

	return (
		<SidebarGroup>
			<SidebarGroupLabel>{label}</SidebarGroupLabel>
			<SidebarMenu>
				{items.map((item) => (
					<SidebarMenuItem key={item.id}>
						<SidebarMenuButton
							isActive={item.id === activeTab}
							onClick={() => {
								onNavigate(item.id);
								if (isMobile) setOpenMobile(false);
							}}
							tooltip={item.title}
							type="button"
						>
							{item.icon}
							<span>{item.title}</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				))}
			</SidebarMenu>
		</SidebarGroup>
	);
}
