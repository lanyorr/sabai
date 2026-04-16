import express from "express";
import Stripe from "stripe";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

app.post("/create-checkout-session", async (req, res) => {
  if (!stripe) {
    return res.status(500).json({
      error: "Stripe secret key is missing. Set STRIPE_SECRET_KEY before starting the server.",
    });
  }

  try {
    const { items = [], amount, origin } = req.body;

    const validItems = Array.isArray(items) && items.length
      ? items.map((item) => ({
          price_data: {
            currency: "usd",
            product_data: {
              name: item.name || "Sabai Smile Product",
              description: item.category || "Product",
            },
            unit_amount: Math.round((Number(item.price) || 0) * 100),
          },
          quantity: Number(item.quantity) || 1,
        }))
      : [{
          price_data: {
            currency: "usd",
            product_data: { name: "Sabai Smile Order" },
            unit_amount: Math.round((Number(amount) || 0) * 100),
          },
          quantity: 1,
        }];

    const baseUrl = origin || "http://localhost:5500";

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: validItems,
      mode: "payment",
      success_url: `${baseUrl}/index.html?payment=success`,
      cancel_url: `${baseUrl}/payments.html?payment=cancel`,
    });

    res.json({ id: session.id });
  } catch (error) {
    res.status(500).json({
      error: error.message || "Unable to create Stripe checkout session.",
    });
  }
});

app.listen(3000, () => console.log("Stripe running on 3000"));