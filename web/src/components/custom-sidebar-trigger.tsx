import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";

export function CustomSidebarTrigger({ label }: { label: string }) {
	return (
		<Tooltip delayDuration={1000}>
			<TooltipTrigger asChild>
				<SidebarTrigger aria-label={label} />
			</TooltipTrigger>
			<TooltipContent className="px-2 py-1" side="right">
				{label}{" "}
				<KbdGroup>
					<Kbd>Ctrl</Kbd>
					<Kbd>b</Kbd>
				</KbdGroup>
			</TooltipContent>
		</Tooltip>
	);
}
