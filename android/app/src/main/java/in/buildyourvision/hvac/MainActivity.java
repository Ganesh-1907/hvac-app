package in.buildyourvision.hvac;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;
import com.razorpay.PaymentData;
import com.razorpay.PaymentResultWithDataListener;

public class MainActivity extends BridgeActivity implements PaymentResultWithDataListener {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RazorpayPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    private RazorpayPlugin razorpay() {
        PluginHandle handle = getBridge() == null ? null : getBridge().getPlugin("RazorpayCheckout");
        return handle == null ? null : (RazorpayPlugin) handle.getInstance();
    }

    @Override
    public void onPaymentSuccess(String paymentId, PaymentData data) {
        RazorpayPlugin plugin = razorpay();
        if (plugin != null) plugin.paid(paymentId, data);
    }

    @Override
    public void onPaymentError(int code, String message, PaymentData data) {
        RazorpayPlugin plugin = razorpay();
        if (plugin != null) plugin.failed(code);
    }
}
