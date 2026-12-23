package in.buildyourvision.hvac;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.razorpay.Checkout;
import com.razorpay.PaymentData;

/** Opens Razorpay's own payment screen. The answer reaches MainActivity, which passes it on here. */
@CapacitorPlugin(name = "RazorpayCheckout")
public class RazorpayPlugin extends Plugin {

    private PluginCall waiting;

    @PluginMethod
    public void open(PluginCall call) {
        JSObject options = call.getObject("options");
        if (options == null || options.getString("key") == null) {
            call.reject("Payment details are missing.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            // The first window was replaced, so its button must stop waiting.
            finish(false, null, "");
            waiting = call;
            try {
                Checkout checkout = new Checkout();
                checkout.setKeyID(options.getString("key"));
                checkout.open(getActivity(), options);
            } catch (Exception e) {
                waiting = null;
                call.reject("The payment window could not open.", e);
            }
        });
    }

    void paid(String paymentId, PaymentData data) {
        finish(true, new String[] { data.getOrderId(), paymentId, data.getSignature() }, "");
    }

    void failed(int code) {
        // Closing the window is not an error. The booking stays unpaid and can be paid again.
        finish(false, null, code == Checkout.PAYMENT_CANCELED ? "" : "The payment did not go through. You can try again.");
    }

    private void finish(boolean paid, String[] ids, String message) {
        PluginCall call = waiting;
        waiting = null;
        if (call == null) return;
        JSObject answer = new JSObject();
        answer.put("paid", paid);
        if (paid) {
            answer.put("orderId", ids[0]);
            answer.put("paymentId", ids[1]);
            answer.put("signature", ids[2]);
        } else {
            answer.put("message", message);
        }
        call.resolve(answer);
    }
}
