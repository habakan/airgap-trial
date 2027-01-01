package org.teavm.classlib.java.security;

import java.security.NoSuchAlgorithmException;
import org.bouncycastle.crypto.ExtendedDigest;
import org.bouncycastle.crypto.digests.SHA256Digest;
import org.bouncycastle.crypto.digests.SHA512Digest;

/** The part of MessageDigest that TeaVM lacks, backed by Bouncy Castle. */
public class TMessageDigest {
    private final ExtendedDigest d;
    private TMessageDigest(ExtendedDigest d) { this.d = d; }
    public static TMessageDigest getInstance(String name) throws NoSuchAlgorithmException {
        switch (name) {
            case "SHA-256": return new TMessageDigest(new SHA256Digest());
            case "SHA-512": return new TMessageDigest(new SHA512Digest());
            default: throw new NoSuchAlgorithmException(name);
        }
    }
    public void update(byte b) { d.update(b); }
    public void update(byte[] b) { d.update(b, 0, b.length); }
    public void update(byte[] b, int off, int len) { d.update(b, off, len); }
    public byte[] digest() { byte[] r = new byte[d.getDigestSize()]; d.doFinal(r, 0); return r; }
    public byte[] digest(byte[] b) { update(b); return digest(); }
    public int getDigestLength() { return d.getDigestSize(); }
    public void reset() { d.reset(); }
}
