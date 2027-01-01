package org.teavm.classlib.java.util;

public final class TStringJoiner {
    private final String sep, pre, suf;
    private StringBuilder b;
    public TStringJoiner(CharSequence sep) { this(sep, "", ""); }
    public TStringJoiner(CharSequence sep, CharSequence pre, CharSequence suf) { this.sep = sep.toString(); this.pre = pre.toString(); this.suf = suf.toString(); }
    public TStringJoiner add(CharSequence s) { if (b == null) b = new StringBuilder(); else b.append(sep); b.append(s); return this; }
    @Override public String toString() { return pre + (b == null ? "" : b) + suf; }
}
