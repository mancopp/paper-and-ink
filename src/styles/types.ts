export const TEXTURES = ['none', 'fine', 'recycled', 'rough'] as const;
export const EDGES = ['clean', 'shadow', 'aged'] as const;
export const LINE_KINDS = ['blank', 'ruled', 'dotted', 'grid'] as const;
export type LineKind = (typeof LINE_KINDS)[number];
export const PAPER_COLORS = ['cream', 'white', 'yellow', 'green', 'kraft'] as const;
export type PaperColor = (typeof PAPER_COLORS)[number];
export const SPACINGS = ['narrow', 'normal', 'wide'] as const;
export const MARGINS = ['none', 'single', 'double'] as const;
export const TOUCHES = ['checkboxes', 'icons', 'highlights', 'strikes', 'links', 'headings', 'dividers', 'quotes', 'tables', 'callouts'] as const;
export type Touch = (typeof TOUCHES)[number];
export const PEN_WEIGHTS = ['thin', 'bold', 'extra-bold'] as const;
export type PenWeight = (typeof PEN_WEIGHTS)[number];
export const CHECKBOX_SHAPES = ['square', 'circle'] as const;
export type CheckboxShape = (typeof CHECKBOX_SHAPES)[number];

export interface Palette {
	paper: string;
	line: string;
	margin: string;
	ink: string;
	heading: string;
	link: string;
}

export interface PaperStyle {
	paper: {
		texture: (typeof TEXTURES)[number];
		edge: (typeof EDGES)[number];
		holes: boolean;
	};
	lines: {
		kind: LineKind;
		spacing: (typeof SPACINGS)[number];
		opacity: number;
		margin: (typeof MARGINS)[number];
		header: (typeof MARGINS)[number];
	};
	ink: {
		opacity: number;
		bleed: boolean;
	};
	font: {
		size: number;
		weight: number;
		headingWeight: number;
	};
	colors: { light: Palette; dark: Palette };
	hand: {
		touches: Record<Touch, boolean>;
		// Stroke width in px at 20px font size; scaled proportionally with text size.
		pen: number;
		checkbox: {
			shape: CheckboxShape;
			size: number;
		};
	};
}
