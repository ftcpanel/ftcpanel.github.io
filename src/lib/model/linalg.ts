// Small dense linear algebra shared by the event models (matchup.ts, powerRatings.ts).

/**
 * Solves M x = rhs for symmetric positive-definite M (n × n, row-major) by Cholesky.
 * All right-hand sides are solved against one factorization.
 */
export function solveSpd(M: Float64Array, n: number, rhs: Float64Array[]): Float64Array[] {
	const L = new Float64Array(n * n);
	for (let i = 0; i < n; i++) {
		for (let j = 0; j <= i; j++) {
			let s = M[i * n + j];
			for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k];
			L[i * n + j] = i === j ? Math.sqrt(s) : s / L[j * n + j];
		}
	}
	return rhs.map((b) => {
		const y = new Float64Array(n);
		for (let i = 0; i < n; i++) {
			let s = b[i];
			for (let k = 0; k < i; k++) s -= L[i * n + k] * y[k];
			y[i] = s / L[i * n + i];
		}
		const x = new Float64Array(n);
		for (let i = n - 1; i >= 0; i--) {
			let s = y[i];
			for (let k = i + 1; k < n; k++) s -= L[k * n + i] * x[k];
			x[i] = s / L[i * n + i];
		}
		return x;
	});
}
