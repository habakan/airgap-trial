package org.bitcoin;
/** There is no native library here, so drongo falls back to Bouncy Castle. Taproot signatures have no fallback. */
public class Secp256k1Context {
    public static boolean isEnabled() { return false; }
    public static long getContext() { return -1; }
}
