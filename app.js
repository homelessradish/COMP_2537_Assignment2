require("dotenv").config();
const express = require("express");
const bcrypt = require("bcrypt");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const Joi = require("joi");
const mongoSanitizer = require("mongo-sanitizer").default;

const app = express();
const PORT = process.env.PORT || 3000;
const saltRounds = 12;
const expireTime = 60 * 60 * 1000; // mins * secs * milli = hr

const mongodb_host = process.env.MONGODB_HOST;
const mongodb_user = process.env.MONGODB_USER;
const mongodb_password = process.env.MONGODB_PASSWORD;
const mongodb_user_database = process.env.MONGODB_USERS_DATABASE;
const mongodb_session_database = process.env.MONGODB_SESSION_DATABASE;
const mongodb_session_secret = process.env.MONGODB_SESSION_SECRET;
const node_session_secret = process.env.NODE_SESSION_SECRET;

const MongoClient = require("mongodb").MongoClient;
const atlasURI = `mongodb+srv://${mongodb_user}:${mongodb_password}@${mongodb_host}/`;
var database = new MongoClient(atlasURI, {});
const userCollection = database.db(mongodb_user_database).collection("users");

app.set('view engine', 'ejs');

app.use(express.urlencoded({extended: false}));
app.use(express.json());

app.use(mongoSanitizer(
    {replaceWith: "_"}
));

var mongoStore = MongoStore.create({
    mongoUrl: `mongodb+srv://${mongodb_user}:${mongodb_password}@${mongodb_host}/${mongodb_session_database}`,
    crypto: {
        secret: mongodb_session_secret
    }
});

async function isAdmin(req) {
    var user = await userCollection.find({name: req.session.name}).toArray();
    if (user[0].user_type == "admin") {
        return true;
    }
    return false;
}

async function adminAuthorization(req, res, next) {
    if (!req.session.authenticated){
        res.redirect("/");
        return;
    } else if (!await isAdmin(req)) {
        res.status(403);
        res.render("403");
        return;
    }
    else {
        next();
    }
}

app.use(session({
    secret: node_session_secret,
    store: mongoStore,
    saveUninitialized: false,
    resave: true
}))

app.get("/", (req, res) => {
    res.render("index", {
        authenticated: req.session.authenticated,
        name: req.session.name
    });
});

app.get("/signup", (req, res) => {
    res.render("signup");
});

app.post("/signupSubmit", async (req, res) => {
    var name = req.body.name;
    var email = req.body.email;
    var password = req.body.password;

    if (name && email && password) {
        const schema = Joi.object(
            {
                name: Joi.string().alphanum().max(20).required(),
                email: Joi.string().email().required(),
                password: Joi.string().max(20).required()
            }
        );

        const validationResult = schema.validate({name, email, password});
        if (validationResult.error != null) {
            console.log(validationResult.error);
            res.redirect("signup");
        } else {
            var hashedPassword = await bcrypt.hash(password, saltRounds);
            await userCollection.insertOne({"name": name, "email": email, "password": hashedPassword, "user_type": "user"});
            req.session.authenticated = true;
            req.session.name = name;
            req.session.cookie.maxAge = expireTime;
            
            res.redirect("/members");
        }
    } else {
        res.render("invalidSignup", {
            name: name,
            email: email,
            password: password
        });
    }
});

app.get('/login', (req,res) => {
    res.render("login");
});

app.post("/loginSubmit", async (req, res) => {
    var email = req.body.email;
    var password = req.body.password;

	const schema = Joi.object(
        {
            email: Joi.string().email().required(),
            password: Joi.string().max(20).required()
        }
    );
	const validationResult = schema.validate({email, password});
	if (validationResult.error != null) {
        console.log(validationResult.error);
        res.redirect("/login");
        return;
	}

	const result = await userCollection.find({email: email}).toArray();

	if (result.length != 1) {
		res.render("invalidLogin");
		return;
	}

	if (await bcrypt.compare(password, result[0].password)) {
		req.session.authenticated = true;
		req.session.name = result[0].name;
		req.session.cookie.maxAge = expireTime;

		res.redirect("/members");
		return;
	} else {
		res.render("invalidLogin");
		return;
	}
});

app.get("/members", (req, res) => {
    if (!req.session.authenticated) {
        res.redirect("/")
        return;
    } else {
        res.render("cats", {name: req.session.name});
        return;
    }
});

app.get("/admin", adminAuthorization, async (req, res) => {
    var users = await userCollection.find().toArray()
    res.render("admin", {users: users});
});

app.post("/toAdmin", async (req, res) => {
    try {
        await userCollection.updateOne({name: req.body.name}, {$set: {user_type: "admin"}});
        res.sendStatus(200);
    } catch (error) {
        console.error('Error promoting user:', error);
        res.sendStatus(500);
    }
});

app.post("/toUser", async (req, res) => {
    try {
        await userCollection.updateOne({name: req.body.name}, {$set: {user_type: "user"}});
        res.sendStatus(200);
    } catch (error) {
        console.error('Error demoting user:', error);
        res.sendStatus(500);
    }
});

app.get("/logout", (req, res) => {
    req.session.destroy();
    res.render("logout");
});

app.use(express.static(__dirname + "/public"));

app.use((req, res) => {
    res.status(404);
    res.render("404");
});

app.listen(PORT, () => {
    console.log(`Server is listening on port ${PORT}`);
});