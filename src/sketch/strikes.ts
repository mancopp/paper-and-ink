const NOT_TEXT = 'input, ul, ol, p, div, blockquote, pre, table, .list-bullet, .list-collapse-indicator, .pai-done';

// Other checked statuses, such as [/] or [?], are still open.
const DONE_TASK = 'li.task-list-item:is([data-task="x"], [data-task="X"], [data-task="-"])';

// Wrap bare text nodes inside done rendered tasks (reading view, and embeds in the editor) so CSS can draw a strike behind them.
function wrapText(parent: HTMLElement): void {
	let run: ChildNode[] = [];
	const flush = () => {
		while (run[0] && run[0].nodeType === Node.TEXT_NODE && !run[0].textContent?.trim()) run.shift();
		const first = run[0];
		if (first && run.some((n) => n.textContent?.trim())) {
			const span = parent.createSpan({ cls: 'pai-done' });
			first.before(span);
			span.append(...run);
		}
		run = [];
	};
	for (const node of Array.from(parent.childNodes)) {
		if (node.instanceOf(HTMLElement) && node.matches(NOT_TEXT)) flush();
		else run.push(node);
	}
	flush();
}

export function wrapDoneTasks(root: HTMLElement): void {
	for (const span of Array.from(root.querySelectorAll('.pai-done'))) {
		if (!span.closest('li.task-list-item')?.matches(DONE_TASK)) span.replaceWith(...Array.from(span.childNodes));
	}
	for (const task of Array.from(root.querySelectorAll<HTMLElement>(DONE_TASK))) {
		if (task.querySelector(':scope > .pai-done, :scope > p > .pai-done')) continue;
		wrapText(task);
		for (const paragraph of Array.from(task.querySelectorAll<HTMLElement>(':scope > p'))) wrapText(paragraph);
	}
}

export function unwrapDoneTasks(root: HTMLElement): void {
	for (const span of Array.from(root.querySelectorAll('.pai-done'))) span.replaceWith(...Array.from(span.childNodes));
}
