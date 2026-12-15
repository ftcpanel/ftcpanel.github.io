<script lang="ts">
	import type { EChartsCoreOption, EChartsType } from 'echarts/core';
	import { chartTheme, type ChartTheme } from './theme.ts';

	let {
		option,
		height = 240,
		label,
		oncategoryclick
	}: {
		/** Built from the current theme; re-run when the OS color scheme flips. */
		option: (theme: ChartTheme) => EChartsCoreOption;
		height?: number;
		/** Accessible description of what the chart shows. */
		label: string;
		/** Clicks anywhere in a category column of the first grid (not just on its bar, which may be tiny). */
		oncategoryclick?: (index: number) => void;
	} = $props();

	let el: HTMLDivElement;
	let chart = $state.raw<EChartsType | null>(null);
	let theme = $state.raw<ChartTheme | null>(null);

	$effect(() => {
		let disposed = false;
		let ro: ResizeObserver | undefined;
		const scheme = matchMedia('(prefers-color-scheme: dark)');
		const onScheme = () => (theme = chartTheme());
		scheme.addEventListener('change', onScheme);
		void import('./echarts.ts').then(({ echarts }) => {
			if (disposed) return;
			theme = chartTheme();
			chart = echarts.init(el, null, { renderer: 'svg' });
			ro = new ResizeObserver(() => chart?.resize());
			ro.observe(el);
		});
		return () => {
			disposed = true;
			scheme.removeEventListener('change', onScheme);
			ro?.disconnect();
			chart?.dispose();
			chart = null;
		};
	});

	$effect(() => {
		if (chart && theme) chart.setOption(option(theme), { notMerge: true });
	});

	$effect(() => {
		const c = chart;
		const handler = oncategoryclick;
		if (!c || !handler) return;
		const zr = c.getZr();
		const inGrid = (x: number, y: number) => c.containPixel({ gridIndex: 0 }, [x, y]);
		const onClick = (e: { offsetX: number; offsetY: number }) => {
			if (!inGrid(e.offsetX, e.offsetY)) return;
			const [i] = c.convertFromPixel({ gridIndex: 0 }, [e.offsetX, e.offsetY]) as number[];
			if (Number.isInteger(i) && i >= 0) handler(i);
		};
		const onMove = (e: { offsetX: number; offsetY: number }) => zr.setCursorStyle(inGrid(e.offsetX, e.offsetY) ? 'pointer' : 'default');
		zr.on('click', onClick);
		zr.on('mousemove', onMove);
		return () => {
			zr.off('click', onClick);
			zr.off('mousemove', onMove);
		};
	});
</script>

<div bind:this={el} role="img" aria-label={label} style:height="{height}px" class="w-full"></div>
