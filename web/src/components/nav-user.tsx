'use client';

import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from '@/components/ui/avatar';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LogOut, UserRound } from 'lucide-react';
import { authClient } from '@/lib/auth-client';

type NavUserProps = {
	displayName: string;
	email: string;
	logoutLabel: string;
	onLogout: () => void;
};

export function NavUser({
	displayName,
	email,
	logoutLabel,
	onLogout,
}: NavUserProps) {
	const { data: session } = authClient.useSession();
	const avatarUrl = session?.user.image;
	const initials = displayName
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0])
		.join('')
		.toUpperCase();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<button
					className="flex min-w-0 items-center gap-2 rounded-md p-1.5 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
					type="button"
				>
					<Avatar className="size-8 shrink-0">
						{avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
						<AvatarFallback>{initials || <UserRound aria-hidden="true" />}</AvatarFallback>
					</Avatar>
					<span className="hidden max-w-40 truncate text-sm font-medium sm:inline">
						{displayName}
					</span>
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-64">
				<DropdownMenuLabel className="flex min-w-0 flex-col gap-1 font-normal">
					<span className="truncate font-medium text-foreground">
						{displayName}
					</span>
					<span className="truncate text-xs text-muted-foreground">
						{email}
					</span>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuItem onClick={onLogout}>
					<LogOut aria-hidden="true" />
					{logoutLabel}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
