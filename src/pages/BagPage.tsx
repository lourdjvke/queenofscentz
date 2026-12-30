import { useState } from 'react';
import { Check, Mail, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BottlePhoto } from '../components/BottlePhoto';
import { Reveal } from '../components/Reveal';
import { StoreTopBar } from '../components/StoreChrome';
import { WebGLRippleOverlay } from '../components/WebGLRippleOverlay';
import { useStore } from '../context/StoreContext';
import { formatNaira, getPerfumeBySlug } from '../data/perfumes';

type CheckoutStep = 'bag' | 'fulfillment' | 'done';
type FulfillmentMethod = 'pickup' | 'delivery';

export function BagPage() {
  const { cart, cartCount, cartSubtotal, updateCartQty, removeFromCart, clearCart } =
    useStore();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [step, setStep] = useState<CheckoutStep>('bag');
  const [method, setMethod] = useState<FulfillmentMethod>('pickup');
  const [customerName, setCustomerName] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [rippleActive, setRippleActive] = useState(false);
  const [rippleOrigin, setRippleOrigin] = useState({ x: 0.5, y: 0.65 });
  const [receiptSent, setReceiptSent] = useState(false);
  const [orderSummary, setOrderSummary] = useState({
    name: '',
    method: 'pickup' as FulfillmentMethod,
    total: 0,
    email: '',
  });

  const totalDiscount = cartSubtotal >= 45000 ? 5000 : 0;
  const deliveryFee = method === 'delivery' ? 2500 : 0;
  const totalBill = Math.max(0, cartSubtotal - totalDiscount + (step === 'fulfillment' ? deliveryFee : 0));

  const handlePlaceOrder = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const btn = e.currentTarget.querySelector('button[type="submit"]');
    if (btn) {
      const rect = btn.getBoundingClientRect();
      setRippleOrigin({
        x: (rect.left + rect.width / 2) / window.innerWidth,
        y: (rect.top + rect.height / 2) / window.innerHeight,
      });
    }
    setOrderSummary({
      name: customerName.trim() || 'Guest',
      method,
      total: Math.max(0, cartSubtotal - totalDiscount + deliveryFee),
      email: email.trim(),
    });
    setRippleActive(true);
  };

  const handleRippleReveal = () => {
    setStep('done');
    clearCart();
  };

  const handleMailReceipt = () => {
    setReceiptSent(true);
  };

  return (
    <>
      <WebGLRippleOverlay
        active={rippleActive}
        origin={rippleOrigin}
        onComplete={handleRippleReveal}
      />

      {step === 'done' ? (
        <div className="min-h-screen w-screen bg-white text-[#161616] flex flex-col items-center justify-center px-6 text-center page-liquid-enter">
          <span className="w-16 h-16 rounded-full bg-[#9E142C] text-white inline-flex items-center justify-center mb-6">
            <Check className="w-8 h-8" strokeWidth={2.2} />
          </span>

          <h1 className="font-[family-name:var(--font-display)] text-[42px] sm:text-[52px] font-semibold tracking-tight leading-none text-[#161616]">
            Thank you
          </h1>

          <p className="mt-3 text-[15px] text-[#666666] max-w-sm leading-relaxed">
            {orderSummary.name}, your {orderSummary.method} order ({formatNaira(orderSummary.total)}) is confirmed and being prepared with a complimentary gift.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full max-w-xs sm:max-w-none justify-center">
            <button
              type="button"
              onClick={handleMailReceipt}
              disabled={receiptSent}
              className="spring-press h-12 px-7 rounded-full bg-[#9E142C] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#831024] disabled:opacity-80 w-full sm:w-auto"
            >
              {receiptSent ? (
                <>
                  <Check className="w-4 h-4" />
                  Receipt sent
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  Mail me my receipt
                </>
              )}
            </button>

            <Link
              to="/store"
              className="spring-press h-12 px-7 rounded-full border border-[#DCDCDC] text-[#161616] text-[14px] font-medium inline-flex items-center justify-center hover:border-[#9E142C] w-full sm:w-auto"
            >
              Back to Store
            </Link>
          </div>
        </div>
      ) : (
        <div className="min-h-screen bg-[#F8F8F8] text-[#161616] pb-28 lg:pb-12 lg:pl-[224px]">

      <StoreTopBar
        title={step === 'fulfillment' ? 'Details' : 'Checkout'}
        backTo={step === 'fulfillment' ? undefined : '/store'}
        rightAction={
          step === 'fulfillment' ? (
            <button
              type="button"
              onClick={() => setStep('bag')}
              className="spring-press h-9 px-3.5 rounded-full bg-white border border-[#ECECEC] inline-flex items-center justify-center text-[12px] font-medium text-[#161616]"
            >
              Edit Bag
            </button>
          ) : (
            <span className="h-9 px-3.5 rounded-full bg-white border border-[#ECECEC] inline-flex items-center justify-center text-[12px] font-medium text-[#161616] tabular-nums whitespace-nowrap shrink-0">
              {cartCount} {cartCount === 1 ? 'item' : 'items'}
            </span>
          )
        }
      />

      <main className="w-full max-w-[780px] mx-auto px-3 sm:px-5 lg:px-8 pt-2 flex flex-col gap-5">
        {step === 'bag' ? (
          <div key="step-bag" className="page-liquid-enter flex flex-col gap-5">
            {!bannerDismissed && (
              <div className="w-full rounded-[16px] bg-[#9E142C] text-white px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-white text-[#9E142C] inline-flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold leading-tight">
                      Free gift for you !
                    </p>
                    <p className="text-[12px] text-white/85 leading-tight mt-0.5">
                      After order confirmation
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  aria-label="Dismiss banner"
                  className="spring-press w-7 h-7 rounded-full inline-flex items-center justify-center text-white/85 hover:text-white shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {cart.length === 0 ? (
              <div className="bg-white rounded-[22px] border border-[#ECECEC] p-10 text-center flex flex-col items-center gap-3">
                <ShoppingBag className="w-7 h-7 text-[#C4C4C4]" strokeWidth={1.6} />
                <p className="text-[14px] text-[#707070]">Your bag is empty.</p>
                <Link
                  to="/store"
                  className="spring-press mt-1 px-6 py-2.5 rounded-full bg-[#9E142C] text-white text-[13px] font-medium hover:bg-[#831024]"
                >
                  Explore Perfumes
                </Link>
              </div>
            ) : (
              <>
                {/* Itemized cards — remove icon anchored top-right, qty stepper bottom-left, price bottom-right (ZERO overlap!) */}
                <div className="flex flex-col gap-3">
                  {cart.map((item, idx) => {
                    const product = getPerfumeBySlug(item.slug);
                    return (
                      <Reveal
                        key={`${item.slug}-${item.sizeLabel}`}
                        delayMs={idx * 45}
                      >
                        <article className="relative bg-white rounded-[20px] border border-[#ECECEC] p-4 flex items-center gap-4">
                          {/* Top-right flat circular remove icon */}
                          <button
                            type="button"
                            onClick={() =>
                              removeFromCart(item.slug, item.sizeLabel)
                            }
                            aria-label={`Remove ${product.name} ${item.sizeLabel}`}
                            className="spring-press absolute top-3 right-3 w-7 h-7 rounded-full bg-[#F5F5F5] text-[#666666] hover:bg-[#EAEAEA] hover:text-[#9E142C] inline-flex items-center justify-center"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={2.2} />
                          </button>

                          <Link
                            to={`/perfume/${product.slug}`}
                            className="w-20 h-20 shrink-0 flex items-center justify-center"
                          >
                            <BottlePhoto
                              product={product}
                              angle="front"
                              className="w-full h-full object-contain"
                              alt={product.name}
                            />
                          </Link>

                          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5 pr-8">
                            <div>
                              <p className="text-[15px] font-semibold text-[#161616] truncate leading-tight">
                                {product.name}
                              </p>
                              <p className="text-[12px] text-[#757575] mt-0.5">
                                {item.sizeLabel} · {item.volume}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-3">
                              <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E2E2] px-1.5 py-0.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartQty(item.slug, item.sizeLabel, -1)
                                  }
                                  aria-label="Decrease quantity"
                                  className="spring-press w-6 h-6 rounded-full inline-flex items-center justify-center text-[#161616]"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="text-[12px] font-semibold tabular-nums min-w-[16px] text-center">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartQty(item.slug, item.sizeLabel, 1)
                                  }
                                  aria-label="Increase quantity"
                                  className="spring-press w-6 h-6 rounded-full inline-flex items-center justify-center text-[#161616]"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <span className="text-[13.5px] sm:text-[14px] font-semibold text-[#9E142C] tabular-nums whitespace-nowrap">
                                {formatNaira(item.unitPrice * item.quantity)}
                              </span>
                            </div>
                          </div>
                        </article>
                      </Reveal>
                    );
                  })}
                </div>

                {/* Bill Details */}
                <section className="flex flex-col gap-3 pt-1">
                  <h2 className="text-[16px] font-semibold text-[#161616]">
                    Bill Details
                  </h2>

                  <div className="bg-white rounded-[22px] border border-[#ECECEC] p-5 flex flex-col gap-4">
                    <button
                      type="button"
                      onClick={() => setStep('fulfillment')}
                      className="spring-press w-full h-13 rounded-full bg-[#9E142C] text-white text-[15px] font-semibold tabular-nums hover:bg-[#831024]"
                    >
                      Total Bill - {formatNaira(totalBill)}
                    </button>

                    <div className="flex flex-col gap-2 text-[13px]">
                      <div className="flex items-center justify-between text-[#5E5E5E]">
                        <span>Subtotal</span>
                        <span className="font-medium text-[#161616] tabular-nums">
                          {formatNaira(cartSubtotal)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#5E5E5E]">
                        <span>Total discount</span>
                        <span className="font-semibold text-[#9E142C] tabular-nums">
                          -{formatNaira(totalDiscount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#5E5E5E]">
                        <span>Shipping</span>
                        <span className="font-medium text-[#161616]">
                          Free pickup · {formatNaira(2500)} delivery
                        </span>
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>
        ) : (
          /* Smooth springy liquid Fulfillment Step: Pickup / Delivery + Name + Email + Place Order */
          <form
            key="step-fulfillment"
            onSubmit={handlePlaceOrder}
            className="page-liquid-enter bg-white rounded-[24px] border border-[#ECECEC] p-6 flex flex-col gap-5"
          >
            {/* Liquid sliding Pickup / Delivery pill switch */}
            <div className="relative grid grid-cols-2 p-1 rounded-full bg-[#F3F3F3] border border-[#E6E6E6]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#9E142C]"
                style={{
                  transform:
                    method === 'pickup' ? 'translateX(0%)' : 'translateX(100%)',
                  transition:
                    'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
              {(['pickup', 'delivery'] as FulfillmentMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`relative z-10 h-10 rounded-full text-[13px] font-semibold capitalize transition-colors ${
                    method === m ? 'text-white' : 'text-[#555555]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[#444444]">
                Full Name
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter your name"
                  className="h-12 px-4 rounded-full bg-[#F8F8F8] border border-[#E6E6E6] text-[14px] text-[#161616] focus:outline-none focus:border-[#9E142C]"
                />
              </label>

              {method === 'delivery' && (
                <label className="page-liquid-enter flex flex-col gap-1.5 text-[13px] font-medium text-[#444444]">
                  Delivery Address
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street address & city"
                    className="h-12 px-4 rounded-full bg-[#F8F8F8] border border-[#E6E6E6] text-[14px] text-[#161616] focus:outline-none focus:border-[#9E142C]"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[#444444]">
                Email for Receipt
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-12 px-4 rounded-full bg-[#F8F8F8] border border-[#E6E6E6] text-[14px] text-[#161616] focus:outline-none focus:border-[#9E142C]"
                />
              </label>
            </div>

            <div className="flex items-center justify-between text-[14px] pt-1 border-t border-[#F0F0F0]">
              <span className="text-[#666666]">
                Total ({method === 'pickup' ? 'Free pickup' : `+${formatNaira(2500)} delivery`})
              </span>
              <span className="text-[16px] font-bold text-[#161616] tabular-nums">
                {formatNaira(totalBill)}
              </span>
            </div>

            <button
              type="submit"
              className="spring-press w-full h-13 rounded-full bg-[#9E142C] text-white text-[15px] font-semibold hover:bg-[#831024]"
            >
              Place Order
            </button>
          </form>
        )}
      </main>
        </div>
      )}
    </>
  );
}
