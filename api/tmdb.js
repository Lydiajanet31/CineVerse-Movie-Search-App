
export default async function handler(req, res) {
    if (req.method !== "GET") {
        return res.status(405).json({
            error: "Method not allowed"
        });
    }

    const apiKey = process.env.TMDB_API_KEY;

    if (!apiKey) {
        return res.status(500).json({
            error: "TMDB API key is not configured."
        });
    }

    const path = req.query.path;

    if (
        typeof path !== "string" ||
        !path.startsWith("/") ||
        path.startsWith("//")
    ) {
        return res.status(400).json({
            error: "Invalid TMDB API path."
        });
    }

    try {
        const url = new URL(
            `https://api.themoviedb.org/3${path}`
        );

        url.searchParams.set("api_key", apiKey);

        for (const [key, value] of Object.entries(req.query)) {
            if (key !== "path" && typeof value === "string") {
                url.searchParams.set(key, value);
            }
        }

        const response = await fetch(url);

        const data = await response.json();

        return res.status(response.status).json(data);

    } catch (error) {
        return res.status(500).json({
            error: "TMDB request failed."
        });
    }
}
