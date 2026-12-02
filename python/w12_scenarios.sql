/* 1) Window function: Rank films by IMDb score within rating (1.5 points)
Scenario: We want a “Top films” list, but it should be fair across ratings (G, PG, PG-13).
 Goal: For each film, show film_id, title, rating, imdb_score, and a column rank_in_rating that ranks films within the same rating from highest score to lowest.
 Required window function: DENSE_RANK() OVER (PARTITION BY rating ORDER BY imdb_score DESC)
 Hint: The PARTITION BY rating means “restart ranking for each rating.”
 Sort: rating, then rank_in_rating, then title. */
SELECT film_id, title, rating, imdb_score,
    DENSE_RANK() OVER(PARTITION BY rating ORDER BY imdb_score DESC) as rank_in_rating
ORDER BY rating, rank_in_rating, title;


/* 2) Window function: Provider catalog “percentile” by IMDb score (2 points)
Scenario: We want to compare films inside each provider’s catalog: which are the “top tier” vs “bottom tier” based on score.
 Goal: Show provider_name, title, imdb_score, and score_percentile within each provider’s catalog using PERCENT_RANK().
 Tables: provider JOIN inventory JOIN film
 ON hint (match instructions):
provider.provider_id matches inventory.provider_id
inventory.film_id matches film.film_id
 Required window function: PERCENT_RANK() OVER (PARTITION BY provider_id ORDER BY imdb_score)
 Hint: Percent rank will be 0 for lowest, 1 for highest (when there are enough rows).
 Sort: provider_name, then score_percentile DESC. */
SELECT provider_name, title, imdb_score,
PERCENT_RANK() OVER (PARTITION BY provider_id ORDER BY imdb_score) as score_percentile
FROM provider
INNER JOIN inventory USING(provider_id)
INNER JOIN film USING(film_id)
ORDER BY provider_name, score_percentile DESC;


/* 3) LAG: Time between purchases for each customer (3 points)
Scenario: We want to understand customer purchasing rhythm—how long between purchases.
 Goal: Show purchase_id, customer_id, purchase_date, purchase_total, and days_since_prev_purchase for each purchase by comparing to the customer’s previous purchase.
 Table: purchase
 Required window function: LAG(purchase_date) OVER (PARTITION BY customer_id ORDER BY purchase_date)
 Hint: Use DATEDIFF(purchase_date, previous_purchase_date) to compute days.
 Sort: customer_id, purchase_date. */
SELECT purchase_id, customer_id, purchase_date, purchase_total,
    DATEDIFF(
        purchase_date, 
        LAG(purchase_date) OVER (PARTITION BY customer_id ORDER BY purchase_date, purchase_id)
    ) AS days_since_prev_purchase
FROM purchase
ORDER BY customer_id, purchase_date;


/* 4) LEAD: Next film a customer acquired (3.5 points)
Scenario: We want to see “what customers tend to get next” after acquiring a film.
 Goal: For each customer, list their acquired films in time order and show the next film title they acquired.
 Tables: customer_library JOIN film
 Required window function: LEAD(title) OVER (PARTITION BY customer_id ORDER BY acquired_date)
 Hint: LEAD looks forward to the next row in the ordered sequence.
 Sort: customer_id, acquired_date. */
SELECT customer_id, title,
	LEAD(title) OVER (PARTITION BY customer_id ORDER BY acquired_date) as next_film_acquired
FROM customer_library
INNER JOIN film USING(film_id)
ORDER BY customer_id;
/* ORDER BY customer_id, acquired_date */


/* 5) Stretch Challenge (1 point)
Scenario: The content team wants a one-line “best of” pick for each provider's catalog, without relying on LIMIT (which won't work per-group in one query).
Goal: Use a CTE with ROW_NUMBER() to show each provider's single highest-rated film — provider name, film title, IMDb score — sorted by provider name.
Hint: PARTITION BY provider inside the window function, then filter the CTE's result to row number 1 in the outer query. */
WITH ranks AS (
    SELECT provider_name, title, imdb_score,
	ROW_NUMBER() OVER(PARTITION BY provider.provider_id ORDER BY imdb_score DESC) AS score_rank
    FROM provider
    INNER JOIN inventory using(provider_id)
    INNER JOIN film using(film_id)
)
SELECT provider_name, title, imdb_score
FROM ranks
WHERE score_rank = 1
ORDER BY provider_name