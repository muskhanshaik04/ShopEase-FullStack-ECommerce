import { useEffect, useState } from "react";
import "./App.css";

const API_URL =
  "https://shopease-fullstack-ecommerce.onrender.com/api/products/";
const AUTH_URL =
  "https://shopease-fullstack-ecommerce.onrender.com/api/accounts/";
const CART_URL = "https://shopease-fullstack-ecommerce.onrender.com/api/cart/";

function App() {
  // Products from Django
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  // Shopping cart from Django
  const [cart, setCart] = useState([]);
  const [cartLoading, setCartLoading] = useState(false);

  // Shopping states
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [showCart, setShowCart] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productQuantity, setProductQuantity] = useState(1);

  // Authentication states
  const [authMode, setAuthMode] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [registerData, setRegisterData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
  });

  // Read API response safely
  const readResponse = async (response) => {
    try {
      return await response.json();
    } catch {
      return {};
    }
  };

  // Convert Django validation errors into readable text
  const getErrorMessage = (data) => {
    if (data.error) {
      return data.error;
    }

    if (data.detail) {
      return data.detail;
    }

    const messages = Object.values(data)
      .flat()
      .map((item) => (typeof item === "string" ? item : JSON.stringify(item)));

    return messages.length > 0
      ? messages.join(" ")
      : "Something went wrong. Please try again.";
  };

  // Convert Django cart response into frontend cart format
  const formatCartItems = (data) => {
    return (data.items || []).map((item) => {
      const product = products.find((product) => product.id === item.product);

      return {
        id: item.id,
        productId: item.product,
        name: item.product_name,
        price: Number(item.product_price),
        image: item.product_image,
        quantity: item.quantity,
        stock: product ? product.stock : 0,
      };
    });
  };

  // Fetch logged-in user's cart from Django
  const fetchCart = async (token) => {
    if (!token) {
      setCart([]);
      return;
    }

    try {
      setCartLoading(true);

      const response = await fetch(CART_URL, {
        method: "GET",
        headers: {
          Authorization: `Token ${token}`,
        },
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      setCart(formatCartItems(data));
    } catch (error) {
      console.error("Fetch cart error:", error);
      alert("Unable to load your shopping cart. " + error.message);
    } finally {
      setCartLoading(false);
    }
  };

  // Update frontend cart using Django response
  const updateCartFromResponse = (data) => {
    if (data.cart) {
      setCart(formatCartItems(data.cart));
    }
  };

  // Check whether a user is already logged in
  useEffect(() => {
    const verifyUser = async () => {
      const token = localStorage.getItem("shopease-token");

      if (!token) {
        return;
      }

      try {
        const response = await fetch(`${AUTH_URL}profile/`, {
          method: "GET",
          headers: {
            Authorization: `Token ${token}`,
          },
        });

        const data = await readResponse(response);

        if (!response.ok) {
          throw new Error("Session expired. Please log in again.");
        }

        setCurrentUser(data.full_name || data.username);

        await fetchCart(token);
      } catch (error) {
        console.error("Profile verification error:", error);
        localStorage.removeItem("shopease-token");
        setCurrentUser(null);
        setCart([]);
      }
    };

    verifyUser();
  }, []);

  // Fetch products from Django API
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setApiError("");

        const response = await fetch(API_URL);

        if (!response.ok) {
          throw new Error("Unable to fetch products from Django.");
        }

        const data = await response.json();

        const formattedProducts = data.map((product) => ({
          id: product.id,
          name: product.name,
          price: Number(product.price),
          category: product.category,
          image: product.image_url,
          description: product.description,
          stock: product.stock,
          is_available: product.is_available,
        }));

        setProducts(formattedProducts);
      } catch (error) {
        console.error("Product API error:", error);
        setApiError(
          "Unable to load products. Please check whether Django is running.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  // Refresh cart stock information when products load
  useEffect(() => {
    if (products.length > 0 && cart.length > 0) {
      setCart((previousCart) =>
        previousCart.map((item) => {
          const product = products.find(
            (product) => product.id === item.productId,
          );

          return {
            ...item,
            stock: product ? product.stock : item.stock,
          };
        }),
      );
    }
  }, [products]);

  // Add product to Django cart
  const addToCart = async (product, quantity = 1) => {
    const token = localStorage.getItem("shopease-token");

    if (!token) {
      alert("Please login before adding products to your cart.");
      openAuth("login");
      return;
    }

    if (quantity < 1 || quantity > product.stock) {
      alert("Sorry! Requested quantity is not available.");
      return;
    }

    try {
      const response = await fetch(`${CART_URL}add/`, {
        method: "POST",
        headers: {
          Authorization: `Token ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          product_id: product.id,
          quantity: quantity,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      updateCartFromResponse(data);
      alert("Product added to cart successfully!");
    } catch (error) {
      console.error("Add to cart error:", error);
      alert(error.message);
    }
  };

  // Increase cart quantity using Django API
  const increaseQuantity = async (itemId) => {
    const token = localStorage.getItem("shopease-token");
    const item = cart.find((cartItem) => cartItem.id === itemId);

    if (!item || !token) {
      return;
    }

    if (item.quantity >= item.stock) {
      alert("Maximum available stock reached.");
      return;
    }

    try {
      const response = await fetch(`${CART_URL}update/${itemId}/`, {
        method: "PATCH",
        headers: {
          Authorization: `Token ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          quantity: item.quantity + 1,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      updateCartFromResponse(data);
    } catch (error) {
      console.error("Increase quantity error:", error);
      alert(error.message);
    }
  };

  // Decrease cart quantity using Django API
  const decreaseQuantity = async (itemId) => {
    const token = localStorage.getItem("shopease-token");
    const item = cart.find((cartItem) => cartItem.id === itemId);

    if (!item || !token) {
      return;
    }

    if (item.quantity === 1) {
      await removeFromCart(itemId);
      return;
    }

    try {
      const response = await fetch(`${CART_URL}update/${itemId}/`, {
        method: "PATCH",
        headers: {
          Authorization: `Token ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          quantity: item.quantity - 1,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      updateCartFromResponse(data);
    } catch (error) {
      console.error("Decrease quantity error:", error);
      alert(error.message);
    }
  };

  // Remove product from Django cart
  const removeFromCart = async (itemId) => {
    const token = localStorage.getItem("shopease-token");

    if (!token) {
      return;
    }

    try {
      const response = await fetch(`${CART_URL}remove/${itemId}/`, {
        method: "DELETE",
        headers: {
          Authorization: `Token ${token}`,
        },
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      updateCartFromResponse(data);
    } catch (error) {
      console.error("Remove cart item error:", error);
      alert(error.message);
    }
  };

  // Open product details
  const openProductDetails = (product) => {
    setSelectedProduct(product);
    setProductQuantity(1);
    setShowCart(false);
    setAuthMode(null);
    window.scrollTo(0, 0);
  };

  // Return to products
  const goBackToProducts = () => {
    setSelectedProduct(null);
    setProductQuantity(1);
    window.scrollTo(0, 0);
  };

  // Go to homepage
  const goHome = () => {
    setSelectedProduct(null);
    setShowCart(false);
    setAuthMode(null);
    setAuthMessage("");
    window.scrollTo(0, 0);
  };

  // Open login or registration
  const openAuth = (mode) => {
    setSelectedProduct(null);
    setShowCart(false);
    setAuthMode(mode);
    setAuthMessage("");
    setShowPassword(false);
    window.scrollTo(0, 0);
  };

  // Save authentication information after successful login/register
  const saveUserSession = async (data) => {
    localStorage.setItem("shopease-token", data.token);
    setCurrentUser(data.full_name || data.username);
    setAuthMode(null);
    setAuthMessage("");
    setShowPassword(false);
    window.scrollTo(0, 0);

    await fetchCart(data.token);
  };

  // Real registration using Django API
  const handleRegister = async (event) => {
    event.preventDefault();

    if (registerData.password !== registerData.confirmPassword) {
      setAuthMessage("Passwords do not match. Please try again.");
      return;
    }

    if (registerData.password.length < 8) {
      setAuthMessage("Password must contain at least 8 characters.");
      return;
    }

    setIsSubmitting(true);
    setAuthMessage("");

    try {
      const response = await fetch(`${AUTH_URL}register/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: registerData.fullName.trim(),
          email: registerData.email.trim(),
          password: registerData.password,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      await saveUserSession(data);

      setRegisterData({
        fullName: "",
        email: "",
        password: "",
        confirmPassword: "",
      });
    } catch (error) {
      console.error("Registration error:", error);
      setAuthMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Real login using Django API
  const handleLogin = async (event) => {
    event.preventDefault();

    setIsSubmitting(true);
    setAuthMessage("");

    try {
      const response = await fetch(`${AUTH_URL}login/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: loginData.email.trim(),
          password: loginData.password,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      await saveUserSession(data);

      setLoginData({
        email: "",
        password: "",
      });
    } catch (error) {
      console.error("Login error:", error);
      setAuthMessage(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Real logout using Django API
  const handleLogout = async () => {
    const token = localStorage.getItem("shopease-token");

    try {
      if (token) {
        await fetch(`${AUTH_URL}logout/`, {
          method: "POST",
          headers: {
            Authorization: `Token ${token}`,
          },
        });
      }
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      localStorage.removeItem("shopease-token");
      setCurrentUser(null);
      setCart([]);
      setAuthMode(null);
      setShowCart(false);
      setSelectedProduct(null);
      setAuthMessage("");
      window.scrollTo(0, 0);
    }
  };

  // Search and category filtering
  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.name
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesCategory =
      selectedCategory === "All" || product.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Cart count
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  // Cart total
  const totalPrice = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );

  return (
    <div className="app">
      {/* Navbar */}
      <header className="navbar">
        <h1 className="logo" onClick={goHome}>
          ShopEase
        </h1>

        <nav>
          <a href="#home" onClick={goHome}>
            Home
          </a>

          <a
            href="#products"
            onClick={() => {
              setSelectedProduct(null);
              setShowCart(false);
              setAuthMode(null);
            }}
          >
            Products
          </a>

          <a
            href="#categories"
            onClick={() => {
              setSelectedProduct(null);
              setShowCart(false);
              setAuthMode(null);
            }}
          >
            Categories
          </a>
        </nav>

        <div className="navbar-actions">
          {!currentUser ? (
            <>
              <button
                className="login-nav-button"
                onClick={() => openAuth("login")}
              >
                Login
              </button>

              <button
                className="register-nav-button"
                onClick={() => openAuth("register")}
              >
                Register
              </button>
            </>
          ) : (
            <>
              <span className="welcome-user">Hi, {currentUser}</span>

              <button className="login-nav-button" onClick={handleLogout}>
                Logout
              </button>
            </>
          )}

          <button
            className="cart-button"
            onClick={() => {
              setSelectedProduct(null);
              setAuthMode(null);
              setShowCart(!showCart);
              window.scrollTo(0, 0);
            }}
          >
            🛒 Cart ({cartCount})
          </button>
        </div>
      </header>

      <main>
        {/* Login and Registration */}
        {authMode && (
          <section className="auth-section">
            <div className="auth-card">
              <h2>
                {authMode === "register"
                  ? "Create Your Account"
                  : "Welcome Back"}
              </h2>

              <p className="auth-subtitle">
                {authMode === "register"
                  ? "Register to get started with ShopEase."
                  : "Login to continue shopping with ShopEase."}
              </p>

              {authMessage && <p className="auth-message">{authMessage}</p>}

              {authMode === "register" ? (
                <form onSubmit={handleRegister}>
                  <label htmlFor="fullName">Full Name</label>

                  <input
                    id="fullName"
                    type="text"
                    placeholder="Enter your full name"
                    value={registerData.fullName}
                    onChange={(event) =>
                      setRegisterData({
                        ...registerData,
                        fullName: event.target.value,
                      })
                    }
                    required
                  />

                  <label htmlFor="registerEmail">Email Address</label>

                  <input
                    id="registerEmail"
                    type="email"
                    placeholder="Enter your email"
                    value={registerData.email}
                    onChange={(event) =>
                      setRegisterData({
                        ...registerData,
                        email: event.target.value,
                      })
                    }
                    required
                  />

                  <label htmlFor="registerPassword">Password</label>

                  <div className="password-field">
                    <input
                      id="registerPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="Create a password"
                      value={registerData.password}
                      onChange={(event) =>
                        setRegisterData({
                          ...registerData,
                          password: event.target.value,
                        })
                      }
                      minLength={8}
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>

                  <label htmlFor="confirmPassword">Confirm Password</label>

                  <div className="password-field">
                    <input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="Confirm your password"
                      value={registerData.confirmPassword}
                      onChange={(event) =>
                        setRegisterData({
                          ...registerData,
                          confirmPassword: event.target.value,
                        })
                      }
                      minLength={8}
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="auth-submit-button"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Creating Account..." : "Create Account"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin}>
                  <label htmlFor="loginEmail">Email Address</label>

                  <input
                    id="loginEmail"
                    type="email"
                    placeholder="Enter your email"
                    value={loginData.email}
                    onChange={(event) =>
                      setLoginData({
                        ...loginData,
                        email: event.target.value,
                      })
                    }
                    required
                  />

                  <label htmlFor="loginPassword">Password</label>

                  <div className="password-field">
                    <input
                      id="loginPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={loginData.password}
                      onChange={(event) =>
                        setLoginData({
                          ...loginData,
                          password: event.target.value,
                        })
                      }
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="auth-submit-button"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Logging In..." : "Login"}
                  </button>
                </form>
              )}

              <div className="auth-switch">
                {authMode === "register" ? (
                  <p>
                    Already have an account?{" "}
                    <button type="button" onClick={() => openAuth("login")}>
                      Login
                    </button>
                  </p>
                ) : (
                  <p>
                    Don't have an account?{" "}
                    <button type="button" onClick={() => openAuth("register")}>
                      Register
                    </button>
                  </p>
                )}
              </div>

              <button className="auth-back-button" onClick={goHome}>
                ← Back to Shopping
              </button>
            </div>
          </section>
        )}

        {/* Homepage and Products */}
        {!showCart && !selectedProduct && !authMode && (
          <>
            <section className="hero" id="home">
              <div className="hero-content">
                <h2>Discover Your Shopping Experience</h2>

                <p>
                  Find the best products at the best prices. Shop smarter with
                  ShopEase!
                </p>

                <a href="#products" className="shop-now">
                  Shop Now
                </a>
              </div>
            </section>

            <section className="products-section" id="products">
              <h2>Our Products</h2>

              <input
                type="text"
                className="search-input"
                placeholder="Search products..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <div className="categories" id="categories">
                {["All", "Electronics", "Fashion", "Accessories"].map(
                  (category) => (
                    <button
                      key={category}
                      className={
                        selectedCategory === category
                          ? "category-button active"
                          : "category-button"
                      }
                      onClick={() => setSelectedCategory(category)}
                    >
                      {category}
                    </button>
                  ),
                )}
              </div>

              {loading && (
                <p className="no-products">Loading products from Django...</p>
              )}

              {apiError && <p className="no-products">{apiError}</p>}

              {!loading && !apiError && (
                <div className="product-grid">
                  {filteredProducts.length > 0 ? (
                    filteredProducts.map((product) => (
                      <div className="product-card" key={product.id}>
                        <img
                          src={product.image}
                          alt={product.name}
                          onClick={() => openProductDetails(product)}
                        />

                        <div className="product-info">
                          <h3>{product.name}</h3>

                          <p className="category-name">{product.category}</p>

                          <p className="price">
                            ₹{product.price.toLocaleString("en-IN")}
                          </p>

                          <button
                            className="add-button"
                            onClick={() => addToCart(product)}
                          >
                            Add to Cart
                          </button>

                          <button
                            className="details-button"
                            onClick={() => openProductDetails(product)}
                          >
                            View Details
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="no-products">No products found.</p>
                  )}
                </div>
              )}
            </section>
          </>
        )}

        {/* Product Details */}
        {selectedProduct && !showCart && !authMode && (
          <section className="product-details">
            <button className="back-button" onClick={goBackToProducts}>
              ← Back to Products
            </button>

            <div className="details-container">
              <div className="details-image">
                <img src={selectedProduct.image} alt={selectedProduct.name} />
              </div>

              <div className="details-info">
                <p className="category-name">{selectedProduct.category}</p>

                <h2>{selectedProduct.name}</h2>

                <p className="details-price">
                  ₹{selectedProduct.price.toLocaleString("en-IN")}
                </p>

                <h3>Product Description</h3>

                <p className="description">{selectedProduct.description}</p>

                <p>Available Stock: {selectedProduct.stock}</p>

                <div className="details-quantity">
                  <span>Quantity:</span>

                  <button
                    onClick={() =>
                      setProductQuantity((quantity) =>
                        Math.max(1, quantity - 1),
                      )
                    }
                  >
                    −
                  </button>

                  <strong>{productQuantity}</strong>

                  <button
                    disabled={productQuantity >= selectedProduct.stock}
                    onClick={() =>
                      setProductQuantity((quantity) =>
                        Math.min(selectedProduct.stock, quantity + 1),
                      )
                    }
                  >
                    +
                  </button>
                </div>

                <h3 className="details-total">
                  Total: ₹
                  {(selectedProduct.price * productQuantity).toLocaleString(
                    "en-IN",
                  )}
                </h3>

                <button
                  className="add-button details-add-button"
                  disabled={selectedProduct.stock === 0}
                  onClick={async () => {
                    await addToCart(selectedProduct, productQuantity);
                    setSelectedProduct(null);
                    setProductQuantity(1);
                  }}
                >
                  Add to Cart
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Shopping Cart */}
        {showCart && !authMode && (
          <section className="cart-section">
            <h2>Shopping Cart</h2>

            {cartLoading ? (
              <p className="no-products">Loading your cart...</p>
            ) : !currentUser ? (
              <div className="empty-cart">
                <p>Please login to view your shopping cart.</p>

                <button
                  className="continue-button"
                  onClick={() => openAuth("login")}
                >
                  Login
                </button>
              </div>
            ) : cart.length === 0 ? (
              <div className="empty-cart">
                <p>Your cart is empty!</p>

                <button
                  className="continue-button"
                  onClick={() => setShowCart(false)}
                >
                  Continue Shopping
                </button>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map((item) => (
                    <div className="cart-item" key={item.id}>
                      <img src={item.image} alt={item.name} />

                      <div className="cart-item-details">
                        <h3>{item.name}</h3>

                        <p>Unit price: ₹{item.price.toLocaleString("en-IN")}</p>

                        <p>
                          Subtotal: ₹
                          {(item.price * item.quantity).toLocaleString("en-IN")}
                        </p>
                      </div>

                      <div className="quantity-controls">
                        <button onClick={() => decreaseQuantity(item.id)}>
                          −
                        </button>

                        <span>{item.quantity}</span>

                        <button
                          onClick={() => increaseQuantity(item.id)}
                          disabled={item.quantity >= item.stock}
                        >
                          +
                        </button>
                      </div>

                      <button
                        className="remove-button"
                        onClick={() => removeFromCart(item.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                <div className="cart-summary">
                  <h3>Total Amount: ₹{totalPrice.toLocaleString("en-IN")}</h3>

                  <button
                    className="continue-button"
                    onClick={() => setShowCart(false)}
                  >
                    Continue Shopping
                  </button>
                </div>
              </>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        <p>© 2026 ShopEase. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default App;
