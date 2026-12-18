const NOT_TEXT = 'input, ul, ol, p, div, blockquote, pre, table, .list-bullet, .list-collapse-indicator, .pai-done';

// Wrap bare text nodes inside checked reading-view tasks so CSS can draw a strike behind them.
function wrapText(parent: HTMLElement): void {
	let run: ChildNode[] = [];
	const flush = () => {
		while (run[0] && run[0].nodeType === Node.TEXT_NODE && !run[0].textContent?.trim()) run.shift();
		const first = run[0];
		if (first && run.some((n) => n.textContent?.trim())) {
			const span = parent.doc.createElement('span');
			span.className = 'pai-done';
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
		if (!span.closest('li.task-list-item.is-checked')) span.replaceWith(...Array.from(span.childNodes));
	}
	for (const task of Array.from(root.querySelectorAll<HTMLElement>('li.task-list-item.is-checked'))) {
		if (task.querySelector(':scope > .pai-done, :scope > p > .pai-done')) continue;
		wrapText(task);
		for (const paragraph of Array.from(task.querySelectorAll<HTMLElement>(':scope > p'))) wrapText(paragraph);
	}
}

export function unwrapDoneTasks(root: HTMLElement): void {
	for (const span of Array.from(root.querySelectorAll('.pai-done'))) span.replaceWith(...Array.from(span.childNodes));
}
