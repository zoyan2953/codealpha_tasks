const productDetailContent = document.getElementById('productDetailContent');

async function loadProduct() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  if (!id) {
    productDetailContent.innerHTML = '<p>Product not found.</p>';
    return;
  }

  const response = await fetch(`/api/products/${id}`);
  if (!response.ok) {
    productDetailContent.innerHTML = '<p>Product not found.</p>';
    return;
  }

  const product = await response.json();
  productDetailContent.innerHTML = `
    <div class="product-detail-grid">
      <img src="${product.imageUrl}" alt="${product.name}" />
      <div>
        <p class="eyebrow">Product Details</p>
        <h1>${product.name}</h1>
        <p class="price">$${Number(product.price).toFixed(2)}</p>
        <p class="subtitle">${product.description}</p>
        <a href="/" class="primary-link">Back to shop</a>
      </div>
    </div>
  `;
}

loadProduct();
