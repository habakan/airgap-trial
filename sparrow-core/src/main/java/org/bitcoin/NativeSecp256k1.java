package org.bitcoin;
import org.bitcoin.NativeSecp256k1Util.AssertFailException;
/** Never called: Secp256k1Context reports the library as missing. */
public class NativeSecp256k1 {
    public static boolean verify(byte[] data, byte[] signature, byte[] pub) { throw new UnsupportedOperationException(); }
    public static byte[] sign(byte[] data, byte[] seckey) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] signWithEntropy(byte[] data, byte[] seckey, byte[] entropy) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static boolean secKeyVerify(byte[] seckey) { throw new UnsupportedOperationException(); }
    public static byte[] computePubkey(byte[] seckey, boolean compressed) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static synchronized void cleanup() { throw new UnsupportedOperationException(); }
    public static long cloneContext() { throw new UnsupportedOperationException(); }
    public static byte[] privKeyTweakMul(byte[] seckey, byte[] tweak) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] privKeyTweakAdd(byte[] seckey, byte[] tweak) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] pubKeyTweakAdd(byte[] pubkey, byte[] tweak, boolean compressed) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] pubKeyTweakMul(byte[] pubkey, byte[] tweak, boolean compressed) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] pubKeyCombine(byte[][] pubkeys, boolean compressed) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] decompress(byte[] pubkey) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static boolean isValidPubKey(byte[] pubkey) { throw new UnsupportedOperationException(); }
    public static byte[] createECDHSecret(byte[] seckey, byte[] pubkey) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] schnorrSign(byte[] data, byte[] secKey, byte[] auxRand) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] schnorrSignWithNonce(byte[] data, byte[] secKey, byte[] nonce) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] schnorrComputeSigPoint(byte[] data, byte[] nonce, byte[] pubkey, boolean compressed) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static boolean schnorrVerify(byte[] sig, byte[] data, byte[] pubx) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] adaptorSign(byte[] seckey, byte[] adaptorPoint, byte[] data, byte[] auxRand) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static boolean adaptorVerify(byte[] adaptorSig, byte[] pubKey, byte[] data, byte[] adaptorPoint) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] adaptorAdapt(byte[] adaptorSec, byte[] adaptorSig) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static byte[] adaptorExtractSecret(byte[] sig, byte[] adaptorSig, byte[] adaptor) throws AssertFailException { throw new UnsupportedOperationException(); }
    public static synchronized boolean randomize(byte[] seed) throws AssertFailException { throw new UnsupportedOperationException(); }
}
