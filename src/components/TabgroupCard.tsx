import { useEffect, useState } from "preact/hooks";
import { Colors, DragHandler } from "../const";
import GroupDetails from "./GroupDetails";
import { TrafficLightButton } from "./TrafficLightButton";

export function truncateText(text?: string, length = 18) {
	if (!text) return;

	if (text.length > length) {
		return text.slice(0, length) + " ...";
	} else {
		return text;
	}
}

function dragProps(onDragStart: DragHandler) {
	return { draggable: true, onDragStart };
}

type TabgroupCardProps = {
	id: number;
	name?: string;
	color: chrome.tabGroups.ColorEnum;
	collapsed: boolean;
	saveHandler: (
		id: number,
		color: chrome.tabGroups.ColorEnum,
		name?: string
	) => Promise<void>;
	closedHandler: (id: number, merged?: { targetGroupId: number, tabs: chrome.tabs.Tab[] }) => void;
};

export default function TabgroupCard({
	id,
	name,
	color,
	collapsed = false,
	saveHandler,
	closedHandler,
}: // count,
TabgroupCardProps) {
	const [count, setCount] = useState(0);
	const [groupDetailIsOpen, setGroupDetailOpen] = useState(!collapsed);

	useEffect(() => {
		fetchTabGroupCount();
	}, []);

	async function fetchTabGroupCount() {
		const queryInfo = {
			groupId: id,
		};
		const tabNumbers = await chrome.tabs.query(queryInfo);
		setCount(tabNumbers.length);
	}

	function toggleGroupDetails(e: MouseEvent) {
		setGroupDetailOpen((prev) => !prev);
	}
	function onDragStart(e: DragEvent) {
		e.dataTransfer?.setData("text", `${id}`);
	}

	async function sortTabs(e?: MouseEvent) {
		e?.stopImmediatePropagation();
		const tabs = await chrome.tabs.query({ groupId: id });
		const sortedTabs = [...tabs].sort((a, b) => a.url?.localeCompare(b.url ?? '') ?? -1);
		// TODO: find a better sorting api in chrome tabs api
		for (let i = 0; i < tabs.length; i++) {
			const id = sortedTabs[i].id;
			if (id) {
				await chrome.tabs.move(id, { index: -1 });
			}
		}
		await new Promise((resolve) => setTimeout(resolve, 100))
		await chrome.tabs.group({
			groupId: id,
			tabIds: sortedTabs.map(({ id }) => id).filter((id): id is number => id != null),
		});
	}

	async function minimizeGroup(e?: MouseEvent) {
		e?.stopImmediatePropagation(); //prevents parent event getting triggered
		const updateProperties: chrome.tabGroups.UpdateProperties = {
			collapsed: true,
		};
		try {
			await chrome.tabGroups.update(id, updateProperties);
			setGroupDetailOpen(false);
		} catch (error) {}
	}
	async function maximizeGroup(e?: MouseEvent) {
		e?.stopImmediatePropagation();
		const updateProperties = {
			collapsed: false,
		};
		try {
			await chrome.tabGroups.update(id, updateProperties);
			setGroupDetailOpen(true);
		} catch (error) {}
	}

	async function closeGroup(e?: MouseEvent) {
		e?.stopImmediatePropagation();

		const queryInfo = {
			groupId: id,
		};
		try {
			const tabsToClose = await chrome.tabs.query(queryInfo);
			const tabIds = tabsToClose
				.map(({ id }) => id)
				.filter((tabId): tabId is number => typeof tabId === "number");
			await chrome.tabs.remove(tabIds);
			closedHandler(id);
		} catch (err) {}
	}

	return (
		<div
			className="tabgroupContainer"
			style={{
				backgroundColor: Colors[color],
				marginBottom: groupDetailIsOpen ? 0 : -13,
			}}>
			<div
				className="tabgroupCard"
				title="Click to open"
				onClick={toggleGroupDetails}
				{...dragProps(onDragStart)}
			>
				<div className="tabgroupData">
					<span className="tabgroupName">{truncateText(name)}</span>
					<span className="tabgroupCount">{count}</span>
				</div>
				<div className="trafficLights">
					<TrafficLightButton
						onClick={sortTabs}
						icon="/icons/sort.svg"
						color="#e388e2"
						tooltip="Sort tabs"
					/>
					<TrafficLightButton
						onClick={minimizeGroup}
						icon="/icons/minus.svg"
						color="#febc30"
						tooltip="Minimize tab group"
					/>
					<TrafficLightButton
						onClick={maximizeGroup}
						icon="/icons/enlarge.svg"
						color="#28c840"
						tooltip="Open tab group"
					/>
					<TrafficLightButton
						onClick={closeGroup}
						icon="/icons/cancel.svg"
						color="#fe5f58"
						tooltip="Close all tabs in the group"
					/>
				</div>
			</div>
			{groupDetailIsOpen && (
				<div className="addButton" onClick={() => saveHandler(id, color, name)}>
					+ Save this tab group
				</div>
			)}
			{groupDetailIsOpen && <GroupDetails id={id} closedHandler={closedHandler} />}
		</div>
	);
}
