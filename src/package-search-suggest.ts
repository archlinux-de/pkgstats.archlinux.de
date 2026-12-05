if (matchMedia("(pointer: coarse)").matches) {
    // datalist is broken on mobile browsers — skip suggestions
} else {
    const DEBOUNCE_MS = 200;
    const MIN_QUERY_LENGTH = 2;
    const SUGGESTION_LIMIT = 10;
    // Match the query syntax accepted by the package API.
    const VALID_QUERY = /^[a-zA-Z0-9][a-zA-Z0-9@:.+_/~-]*$/;

    const input = document.querySelector<HTMLInputElement>("#package-search");

    if (input) {
        const datalist = document.createElement("datalist");
        datalist.id = "package-suggestions";
        input.after(datalist);
        input.setAttribute("list", "package-suggestions");

        let controller: AbortController | null = null;
        let timer: ReturnType<typeof setTimeout>;
        let previousValue = input.value;

        const isSuggestion = (query: string): boolean =>
            datalist.querySelector(`option[value="${CSS.escape(query)}"]`) !==
            null;

        const isSelection = (query: string): boolean => {
            const lengthDiff = query.length - previousValue.length;
            return lengthDiff > 1 && isSuggestion(query);
        };

        const fetchSuggestions = async (
            query: string,
            signal: AbortSignal,
        ): Promise<string[]> => {
            const res = await fetch(
                `/api/packages?query=${encodeURIComponent(query)}&limit=${SUGGESTION_LIMIT}`,
                { signal },
            );
            if (!res.ok) {
                return [];
            }
            const data = await res.json();
            return data.packagePopularities.map(
                (p: { name: string }) => p.name,
            );
        };

        const updateDatalist = (names: string[]): void => {
            datalist.replaceChildren(
                ...names.map((name) => {
                    const option = document.createElement("option");
                    option.value = name;
                    return option;
                }),
            );
        };

        input.addEventListener("input", () => {
            clearTimeout(timer);
            controller?.abort();
            const query = input.value.trim();

            if (isSelection(query)) {
                input.form?.submit();
                return;
            }

            previousValue = query;

            if (query.length < MIN_QUERY_LENGTH || !VALID_QUERY.test(query)) {
                updateDatalist([]);
                return;
            }

            timer = setTimeout(async () => {
                controller = new AbortController();

                try {
                    updateDatalist(
                        await fetchSuggestions(query, controller.signal),
                    );
                } catch (e) {
                    if (e instanceof DOMException && e.name === "AbortError") {
                        return;
                    }
                    throw e;
                }
            }, DEBOUNCE_MS);
        });
    }
}
